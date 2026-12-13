use snow::{Builder, HandshakeState, TransportState};
use thiserror::Error;

/// Mutually authenticated, forward-secret Noise protocol suite.
pub const NOISE_PATTERN: &str = "Noise_XX_25519_ChaChaPoly_BLAKE2s";

#[derive(Debug, Error)]
pub enum CryptoError {
    #[error("noise protocol error: {0}")]
    Noise(#[from] snow::Error),
    #[error("handshake is not complete")]
    HandshakeIncomplete,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HandshakeRole {
    Initiator,
    Responder,
}

/// Manages the 3-message Noise XX handshake before upgrading to transport encryption.
pub struct NoiseSession {
    state: HandshakeState,
}

impl NoiseSession {
    pub fn new(role: HandshakeRole) -> Result<Self, CryptoError> {
        let builder = Builder::new(NOISE_PATTERN.parse()?);
        let keypair = builder.generate_keypair()?;
        let builder = builder.local_private_key(&keypair.private);

        let state = match role {
            HandshakeRole::Initiator => builder.build_initiator()?,
            HandshakeRole::Responder => builder.build_responder()?,
        };
        Ok(Self { state })
    }

    pub fn write_message(&mut self, payload: &[u8], out: &mut [u8]) -> Result<usize, CryptoError> {
        Ok(self.state.write_message(payload, out)?)
    }

    pub fn read_message(&mut self, input: &[u8], out: &mut [u8]) -> Result<usize, CryptoError> {
        Ok(self.state.read_message(input, out)?)
    }

    pub fn is_finished(&self) -> bool {
        self.state.is_handshake_finished()
    }

    /// Upgrade the completed handshake into a transport cipher and return the
    /// handshake hash for SAS verification.
    pub fn into_transport(self) -> Result<(SessionCipher, Vec<u8>), CryptoError> {
        if !self.state.is_handshake_finished() {
            return Err(CryptoError::HandshakeIncomplete);
        }
        let hash = self.state.get_handshake_hash().to_vec();
        let transport = self.state.into_transport_mode()?;
        Ok((SessionCipher { state: transport }, hash))
    }
}

/// End-to-end encrypted transport cipher (ChaCha20-Poly1305 AEAD).
pub struct SessionCipher {
    state: TransportState,
}

impl SessionCipher {
    pub fn encrypt(&mut self, plaintext: &[u8]) -> Result<Vec<u8>, CryptoError> {
        let mut buf = vec![0u8; plaintext.len() + 16];
        let len = self.state.write_message(plaintext, &mut buf)?;
        buf.truncate(len);
        Ok(buf)
    }

    pub fn decrypt(&mut self, ciphertext: &[u8]) -> Result<Vec<u8>, CryptoError> {
        let mut buf = vec![0u8; ciphertext.len()];
        let len = self.state.read_message(ciphertext, &mut buf)?;
        buf.truncate(len);
        Ok(buf)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::identity::derive_sas_code;

    #[test]
    fn noise_xx_roundtrip_and_matching_sas() {
        let mut initiator = NoiseSession::new(HandshakeRole::Initiator).unwrap();
        let mut responder = NoiseSession::new(HandshakeRole::Responder).unwrap();

        let mut buf1 = [0u8; 1024];
        let mut buf2 = [0u8; 1024];

        // -> e
        let n1 = initiator.write_message(&[], &mut buf1).unwrap();
        responder.read_message(&buf1[..n1], &mut buf2).unwrap();

        // <- e, ee, s, es
        let n2 = responder.write_message(&[], &mut buf1).unwrap();
        initiator.read_message(&buf1[..n2], &mut buf2).unwrap();

        // -> s, se
        let n3 = initiator.write_message(&[], &mut buf1).unwrap();
        responder.read_message(&buf1[..n3], &mut buf2).unwrap();

        let (mut i_cipher, i_hash) = initiator.into_transport().unwrap();
        let (mut r_cipher, r_hash) = responder.into_transport().unwrap();

        assert_eq!(derive_sas_code(&i_hash), derive_sas_code(&r_hash));

        let ct = i_cipher.encrypt(b"IntekDesk secret frame").unwrap();
        let pt = r_cipher.decrypt(&ct).unwrap();
        assert_eq!(pt, b"IntekDesk secret frame");

        // Tampered ciphertext must be rejected by Poly1305 authentication tag.
        let mut tampered = ct.clone();
        tampered[0] ^= 0xFF;
        assert!(r_cipher.decrypt(&tampered).is_err());
    }
}

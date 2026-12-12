use ed25519_dalek::{Signature, Signer, SigningKey, Verifier, VerifyingKey};
use rand::rngs::OsRng;
use sha2::{Digest, Sha256};

/// Long-term cryptographic identity for an IntekDesk device.
pub struct DeviceIdentity {
    signing_key: SigningKey,
}

impl DeviceIdentity {
    /// Generate a fresh Ed25519 device identity using the OS CSPRNG.
    pub fn generate() -> Self {
        let signing_key = SigningKey::generate(&mut OsRng);
        Self { signing_key }
    }

    pub fn verifying_key(&self) -> VerifyingKey {
        self.signing_key.verifying_key()
    }

    pub fn public_key_bytes(&self) -> [u8; 32] {
        self.verifying_key().to_bytes()
    }

    /// Derive a short, human-readable IntekDesk Device ID (e.g., "482-917-034")
    /// deterministically from the device's Ed25519 public key.
    pub fn device_id(&self) -> String {
        device_id_from_pubkey(&self.public_key_bytes())
    }

    pub fn sign(&self, message: &[u8]) -> Signature {
        self.signing_key.sign(message)
    }

    pub fn verify(pubkey: &[u8; 32], message: &[u8], signature: &[u8; 64]) -> bool {
        let Ok(verifying_key) = VerifyingKey::from_bytes(pubkey) else {
            return false;
        };
        let sig = Signature::from_bytes(signature);
        verifying_key.verify(message, &sig).is_ok()
    }
}

pub fn device_id_from_pubkey(pubkey: &[u8; 32]) -> String {
    let hash = Sha256::digest(pubkey);
    let num = u64::from_be_bytes(hash[0..8].try_into().expect("slice length")) % 1_000_000_000;
    format!(
        "{:03}-{:03}-{:03}",
        num / 1_000_000,
        (num / 1_000) % 1_000,
        num % 1_000
    )
}

/// Derive a 6-digit Short Authentication String (SAS) from a Noise handshake hash.
/// Both peers compare this code out-of-band (or via QR) to rule out MITM attacks.
pub fn derive_sas_code(handshake_hash: &[u8]) -> String {
    let digest = Sha256::digest(handshake_hash);
    let value = u32::from_be_bytes(digest[0..4].try_into().expect("slice length")) % 1_000_000;
    format!("{value:06}")
}

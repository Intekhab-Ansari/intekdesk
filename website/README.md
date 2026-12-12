# IntekDesk Website

Official marketing and download site for **IntekDesk** (Windows, macOS, Linux, Android, and Self-Hosted Relay).

## Folder Structure
```text
website/
├── public/               # IntekDesk SVG vector logo & icon
├── src/
│   ├── components/       # Modular sections (Navbar, Hero, Downloads, Security, Comparison, FAQ, Footer)
│   ├── data/             # Centralized release links, features, comparison, and FAQ data
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
└── package.json
```

## Updating Download Links
Edit `src/data/downloads.ts` to point each platform button to your published GitHub Releases URLs (`.exe`, `.msi`, `.dmg`, `.AppImage`, `.deb`, `.apk`).

## Local Development
```bash
npm install
npm run dev
```

## Deploy
Works out of the box on **Vercel**, **Netlify**, or **GitHub Pages** with root directory set to `website/`.

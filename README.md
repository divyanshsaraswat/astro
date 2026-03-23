# Astro: The Agentic File Command Center 🌌🛰️

Astro is a premium, AI-powered desktop agent designed to transform how you manage your filesystem. Built with **Electron** and powered by **Gemini 2.0 Flash**, Astro provides a minimalist "Bottom-Up" interface for autonomous file operations.

## ✨ Features

- **🧠 Agentic Intelligence**: Resolves complex, multi-turn natural language commands like "find my resume" followed by "now rename this to resume-2026.pdf".
- **🧭 Smart Semantic Matching**: Matches descriptive queries (e.g., "setup file") to their actual filenames using an LLM-powered backend.
- **📐 Modern Minimalism**: A sleek, bottom-anchored interface with Inter/Outfit typography and premium slide-in sidebar for process logs.
- **🚀 Bulletproof Operations**: Handles cross-device moves (EXDEV) and semantic path corrections autonomously.
- **⌨️ Keyboard First**: Accessible instantly via `Ctrl+Space` global shortcut.

## 🛠️ Installation & Setup

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v16 or higher)
- An [OpenRouter](https://openrouter.ai/) API Key

### 2. Clone & Install
```bash
git clone <repository-url>
cd Astro
npm install
```

### 3. Configuration
Rename `.env.example` to `.env` and add your OpenRouter API key:
```env
OPENROUTER_API_KEY=your_key_here
```

### 4. Run
```bash
npm start
```

## 🎮 How to Use
- **Ctrl+Space**: Toggle the Astro Command Center.
- **Search**: "Find the MikTeX setup file"
- **Multi-turn**: "Now open it" or "Rename this to final.exe"
- **Management**: "Move the screenshot to documents"

## 📑 Tech Stack
- **Frontend**: Vanilla JS, CSS (Custom Design System), HTML5
- **Backend**: Node.js, Electron, FS/Promises
- **AI**: Google Gemini 2.0 Flash (via OpenRouter API)

---
*Created with ❤️ by Antigravity.*

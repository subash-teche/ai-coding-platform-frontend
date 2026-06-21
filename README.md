# MVP Apps Studio - Frontend Client

The frontend is a single-page React application powered by Vite, providing a dashboard console, interactive file trees, code editors, AI panels, sandboxed runners, and website builders.

---

## 🛠️ Technology Stack

- **Builder/Bundler**: Vite
- **UI Library**: React (v18+)
- **Styling**: Tailwind CSS & Lucide React icons
- **Code Editor**: `@monaco-editor/react` (Monaco Editor)
- **Sockets Channel**: `socket.io-client`
- **Python Compiler**: Pyodide (WebAssembly client-side sandbox)
- **Routing**: `react-router-dom`

---

## 📂 Project Architecture

```
frontend/
├── public/              # Static assets
│   ├── bg-login.jpg     # Login glassmorphic background
│   └── mvp-logo.png     # Logo icons
├── src/
│   ├── assets/          # Static css templates
│   ├── components/      # UI Layout views
│   │   ├── AuthScreen.jsx   # Prefilled signup/login views
│   │   ├── CustomModal.jsx  # Customized alerts and prompts
│   │   ├── Dashboard.jsx    # Projects table, search filters, and members dialog
│   │   └── Workspace.jsx    # Code editor, file trees, run compilers, and resizers
│   ├── utils/
│   │   └── api.js       # Backend Fetch client helper
│   ├── index.css        # Core styling entrypoint
│   └── main.jsx         # App bootstrapping
├── index.html           # Document template wrapper
└── tailwind.config.js   # Style custom configuration
```

---

## 🚀 Running the Client

1. Install dependencies:
   ```bash
   npm install
   ```

2. Launch the local Vite development server:
   ```bash
   npm run dev
   ```

3. Compile production bundle:
   ```bash
   npm run build
   ```

The Vite dev server runs at `http://localhost:5173`. Open this address in your browser to view the dev console.

---

## 💡 Advanced Features Guide

### 1. Monaco Code Editor & Auto-Saving
- Monaco is integrated with full auto-saving: typing changes are debounced, sending update requests to the server `1.2s` after the user stops typing.
- A status badge shows `Saved`, `Saving...`, or `Unsaved` in the header bar.
- Manual saving is bound to `Ctrl + S`.

### 2. Website Builder Live Preview & Resizer
- The Website Builder combines `index.html`, `styles.css`, and `script.js` from the workspace tree into a virtual preview document.
- It injects CSS styling and JS behavioral code directly into an isolated `iframe` displaying hot reloads instantly.
- Resizer Dividers between the editor and preview panel allow users to drag and adjust heights. Dragging activates an overlay that suspends iframe pointer events, preventing drag freezes.

### 3. Client-Side WASM Python Runner
- Integrates Pyodide to load and run Python scripts sandboxed in the browser.
- Before execution, the system recursively creates folder directories and writes all project files into Pyodide's virtual WebAssembly filesystem. This enables standard Python module imports (e.g. `import utils.math`) across nested structures.

### 4. Overlapping Member Avatar Chips
- Projects list in [Dashboard.jsx](file:///c:/Users/Subash/project/ai-coding-workspace/frontend/src/components/Dashboard.jsx) displays overlapping user initials for all project members.
- The owner's chip is highlighted with a violet gradient ring, while invited collaborator chips are styled with slate backgrounds.
- Clicking the Members button loads a dashboard modal to add/remove users or view pending email invitation statuses.

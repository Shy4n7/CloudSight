# ☁️ CloudSight

[![Electron](https://img.shields.io/badge/Electron-28.3-blue?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-19.0-blue?logo=react&logoColor=white)](https://react.dev/)
[![SQLite](https://img.shields.io/badge/SQLite-3.x-003B57?logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Vite](https://img.shields.io/badge/Vite-6.x-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Style](https://img.shields.io/badge/Tailwind-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

**CloudSight** is a high-performance multi-cloud resource monitoring dashboard. It provides a unified interface to visualize, alert, and analyze infrastructure across AWS, Azure, and GCP, all from a native desktop application.

---

## 🚀 Why CloudSight?

I built this project to explore the intersection of **Cloud Infrastructure** and **Native Desktop Development**. The goal was to bridge the gap between disparate cloud consoles and common monitoring needs into a single, cohesive experience.

### 🧠 Learning Journey
This project was a hands-on exploration into new technical domains:
- **Cloud Engineering:** Learning how to interface with diverse cloud APIs and standardizing telemetry data.
- **Modern Frameworks:** Mastering **React 19** and **Electron** to build a high-performance desktop experience.
- **Architectural Patterns:** Implementing the **Main/Renderer separation** profile and secure IPC communication.
- **Native Integration:** Using OS-native components like the **System Tray** and **Keychain** for a professional feel.


---

## ✨ Key Features

- **🌐 Provider Agnostic:** Unified view for AWS EC2, Azure VMs, and GCP Compute instances.
- **📈 Real-time Analytics:** Reactive charts showing CPU, Memory, and Disk trends.
- **🚨 Intelligent Alerting:** Threshold-based incident detection with recovery-streak logic to prevent "flapping" alerts.
- **🛡️ Secure By Design:** OS-level keychain integration (Windows Credential Manager) for cloud API keys.
- **📂 Compliance Export:** One-click CSV export for historical metric auditing.
- **🌓 Adaptive UI:** Sleek, modern dashboard with dark/light mode support.

---

## 🛠️ Technical Stack

- **Frontend:** React 19, Recharts (Time-series visualization), Tailwind CSS (Layout).
- **Backend:** Electron (Main Process), Node.js.
- **Database:** SQLite (Better-SQLite3) with Write-Ahead Logging (WAL) for high concurrency.
- **Security:** `electron-keytar` for AES-encrypted credential storage.
- **Build System:** Vite for lightning-fast HMR and bundling.

---

## ⚙️ Installation & Setup

1. **Clone the Repo:**
   ```bash
   git clone https://github.com/Shy4n7/CloudSight.git
   cd CloudSight
   ```

2. **Install Dependencies:**
   ```bash
   npm install
   ```

3. **Rebuild Native Modules:**
   ```bash
   npx electron-builder install-app-deps
   ```

4. **Run in Development:**
   ```bash
   npm run dev
   ```

5. **Build for Production:**
   ```bash
   npm run build
   ```

---

## 🔑 Default Credentials

- **Username:** `admin`
- **Password:** `admin123`

---

## 🗺️ Future Roadmap

- [ ] **AI Anomaly Detection:** Predictive trend analysis for capacity planning.
- [ ] **Custom Plugin System:** Allow users to write their own metric collectors.
- [ ] **Mobile Companion:** Real-time push notifications via a mobile app.

---

## 📄 License

Distributed under the **ISC License**. See `package.json` for details.

---

Developed with ❤️ by [Shyan](https://github.com/Shy4n7)

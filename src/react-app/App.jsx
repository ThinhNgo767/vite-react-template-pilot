import "./App.css";
import { Routes, Route } from "react-router-dom";

import DashBoard from "./component/DashBoard/DashBoard";
import TelegramDownload from "./component/Telegram/TelegramDownload";
import MediaDownload from "./component/Medias/MediaDownload";
import PilotAddAccount from "./component/PilotAddAccount/PilotAddAccount";
// ── App chính ─────────────────────────────────────────────────
export default function App() {
  return (
    <div className="App">
      <Routes>
        <Route path="/" element={<DashBoard />}>
          <Route index element={<TelegramDownload />} />
          <Route path="social" element={<MediaDownload />} />
          <Route path="add-account" element={<PilotAddAccount />} />
        </Route>
      </Routes>
    </div>
  );
}

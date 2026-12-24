import { useState, useEffect, useRef } from "react";
import { FcPicture, FcClapperboard, FcKindle, FcList } from "react-icons/fc";
import {
  HiOutlineDownload,
  HiFolderDownload,
  HiCheck,
  HiOutlineRefresh,
} from "react-icons/hi";
import { useWindowSize } from "../../hook/useWindowSize.js";
import { S } from "../../styles/TelegramStyle.js";
// ── Helpers ───────────────────────────────────────────────────
function formatSize(bytes) {
  if (!bytes) return null;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}
function formatDuration(seconds) {
  if (!seconds) return null;
  const totalSeconds = Math.floor(seconds); // Cắt phần thập phân
  const hour = Math.floor(totalSeconds / 60 / 60);
  const mins = Math.floor((totalSeconds / 60) % 60);
  const secs = totalSeconds % 60;
  if (hour === 0) {
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  // Bug cũ: padStart(2, "") không đệm được gì -> sửa thành "0"
  return `${String(hour).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
function classify(msg) {
  if (msg.startsWith("✅") || msg.startsWith("🎉") || msg.startsWith("🟢"))
    return "success";
  if (msg.startsWith("❌")) return "error";
  if (msg.startsWith("⏳") || msg.startsWith("📦") || msg.startsWith("🔍"))
    return "info";
  if (msg.startsWith("⚠")) return "warn";
  return "";
}
// ── Nút tái sử dụng ──────────────────────────────────────────
function Btn({
  onClick,
  disabled,
  variant = "secondary",
  children,
  style,
  title = "",
}) {
  const base = {
    ...S.btnBase,
    ...(variant === "primary"
      ? { background: "var(--accent)", color: "#fff" }
      : {
          background: "var(--surface2)",
          color: "var(--text-dim)",
          border: "1px solid var(--border)",
        }),
    ...(disabled ? { opacity: 0.45, cursor: "not-allowed" } : {}),
    ...style,
  };
  return (
    <button style={base} onClick={onClick} disabled={disabled} title={title}>
      {children}
    </button>
  );
}
const uri = import.meta.env.VITE_URI_ROOT_API;
const key = import.meta.env.VITE_API_KEY;
// ── App chính ─────────────────────────────────────────────────
export default function TelegramDownload() {
  const [url, setUrl] = useState("");
  const [prefix, setPrefix] = useState("");
  const [filter, setFilter] = useState("all");
  const [status, setStatus] = useState({ type: "", text: "Đang khởi động..." });
  const [busy, setBusy] = useState(false);
  const [logs, setLogs] = useState([]);
  const [fileList, setFileList] = useState([]); // [{index, ext, size, downloading, done, error}]
  const logRef = useRef(null);

  const { width } = useWindowSize();

  // Tự scroll log xuống dưới
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [logs]);
  function addLog(msg) {
    const time = new Date().toLocaleTimeString("vi-VN");
    setLogs((prev) => [...prev, { time, msg, cls: classify(msg) }]);
  }
  function setDot(type, text) {
    setStatus({ type, text });
  }
  // Kiểm tra server khi load
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${uri}/api/v1/telegram/status`);
        const data = await res.json();
        if (data.ready) {
          addLog("🟢 Bot đã sẵn sàng!");
          setDot("ready", "Sẵn sàng");
        } else {
          addLog("⚠ Server đang khởi động Telegram...");
          setDot("busy", "Đang kết nối...");
        }
      } catch {
        addLog("❌ Không kết nối được server. Đảm bảo server.js đang chạy.");
        setDot("error", "Mất kết nối server");
      }
    })();
  }, []);
  // Paste từ clipboard
  async function handlePaste() {
    try {
      const text = await navigator.clipboard.readText();
      setUrl(text);
    } catch {
      addLog("⚠ Không đọc được clipboard — hãy dán thủ công.");
    }
  }
  // Bước 1: lấy info (danh sách file)
  async function handleFetch() {
    const link = url.trim();
    if (!link) {
      addLog("⚠ Vui lòng nhập link Telegram.");
      return;
    }
    if (!link.includes("t.me/")) {
      addLog("❌ Link phải chứa t.me/");
      return;
    }
    setBusy(true);
    setFileList([]);
    setDot("busy", "Đang phân tích...");
    addLog("🔍 Đang phân tích link...");
    try {
      const res = await fetch(
        `${uri}/api/info?link=${encodeURIComponent(link)}&filter=${filter}`,
      );
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      const list = data.files.map((f) => ({
        ...f,
        downloading: false,
        done: false,
        dlError: null,
      }));
      setFileList(list);
      addLog(
        `✅ Tìm thấy ${data.total} file. Nhấn "Tải" để download từng file.`,
      );
      setDot("ready", "Sẵn sàng tải");
    } catch (e) {
      addLog(`❌ ${e.message}`);
      setDot("error", "Lỗi");
    } finally {
      setBusy(false);
    }
  }
  async function downloadFile(file) {
    const dlUrl = `${uri}${file.download.trim()}`;
    const name = prefix ? prefix : file.defaultName;
    // 1. Cập nhật UI trạng thái bắt đầu tải
    setFileList((prev) =>
      prev.map((f) =>
        f.index === file.index
          ? { ...f, downloading: true, progress: 0, dlError: null }
          : f,
      ),
    );
    addLog(
      `⏳ Bắt đầu tải file ${file.index + 1}/${fileList.length} (${name}.${file.ext})...`,
    );
    addLog(`📦 Safari sẽ hỏi lưu vào "Photos" hoặc "Files".`);
    try {
      // 2. Fetch file có truyền Header API Key
      const response = await fetch(dlUrl, {
        method: "GET",
        headers: {
          "x-api-key": key,
        },
      });
      if (!response.ok) throw new Error("Không thể tải file từ server");
      // -------------------------------------------------------------
      // 3. ĐỌC STREAM VÀ TÍNH PHẦN TRĂM (%) TIẾN ĐỘ
      // -------------------------------------------------------------
      const contentLength = response.headers.get("Content-Length");
      const totalBytes = contentLength ? parseInt(contentLength, 10) : 0;
      const reader = response.body.getReader();
      let loadedBytes = 0;
      const chunks = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        loadedBytes += value.length;
        // Cập nhật % nếu Server trả về Content-Length
        if (totalBytes > 0) {
          const percent = Math.round((loadedBytes / totalBytes) * 100);
          // Cập nhật progress vào fileList State
          setFileList((prev) =>
            prev.map((f) =>
              f.index === file.index ? { ...f, progress: percent } : f,
            ),
          );
        }
      }
      // -------------------------------------------------------------
      // 4. GỘP CHUNKS THÀNH BLOB VÀ KÍCH HOẠT DOWNLOAD
      // -------------------------------------------------------------
      const contentType =
        response.headers.get("Content-Type") || "application/octet-stream";
      const blob = new Blob(chunks, { type: contentType });
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `${name}_${file.index}.${file.ext}`;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      // Dọn dẹp bộ nhớ
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
      // 5. Đánh dấu hoàn thành
      setTimeout(() => {
        setFileList((prev) =>
          prev.map((f) =>
            f.index === file.index
              ? { ...f, downloading: false, progress: 100, done: true }
              : f,
          ),
        );
        addLog(
          `✅ File ${file.defaultName}.${file.ext} đã được gửi về trình duyệt!`,
        );
        const allDone = fileList.every((f) => f.index === file.index || f.done);
        if (allDone) {
          setDot("ready", "Hoàn tất!");
          addLog("🎉 Tất cả file đã được tải!");
        }
      }, 1200);
    } catch (error) {
      console.error("Lỗi tải file:", error);
      addLog(
        `❌ File ${file.defaultName}.${file.ext} tải thất bại: ${error.message}`,
      );
      setFileList((prev) =>
        prev.map((f) =>
          f.index === file.index
            ? { ...f, downloading: false, dlError: error.message }
            : f,
        ),
      );
    }
  }
  // Tải tất cả tuần tự (delay 800ms giữa các file để Safari không bị chặn)
  async function downloadAll() {
    for (const file of fileList) {
      if (file.done) continue;
      downloadFile(file);
      await new Promise((r) => setTimeout(r, 800));
    }
  }
  function reDownload(idx) {
    setFileList((prev) =>
      prev.map((f) => (f.index === idx ? { ...f, done: false } : f)),
    );
  }
  function clearLog() {
    setLogs([]);
    setTimeout(() => {
      addLog("🟢 Bot đã sẵn sàng!");
    }, 500);
  }
  const MEDIA_OPTIONS = [
    { value: "all", icon: "📥", label: "Tất cả", sub: "video + ảnh" },
    { value: "video", icon: "🎬", label: "Video", sub: "mp4, mkv..." },
    { value: "image", icon: "🖼", label: "Ảnh", sub: "jpg, png..." },
  ];
  return (
    <div style={width < 450 ? S.pageResponsive : S.page}>
      {/* Header */}
      <div style={S.header}>
        <div
          style={
            status.type === "ready"
              ? { ...S.headerIcon, ...S.headerIconBgOn }
              : { ...S.headerIcon, ...S.headerIconBgOff }
          }
        >
          ✈
        </div>

        <h2 style={S.h2}>Telegram Downloader</h2>

        <span style={S.versionTag}>
          <span
            id="bot_online"
            style={
              status.type === "ready"
                ? { color: "#97b72b", backgroundColor: "#97b72b" }
                : { color: "#e93232", backgroundColor: "#e93232" }
            }
          ></span>{" "}
          v3.0.1
        </span>
      </div>

      {/* Config card */}
      <div style={S.card}>
        {/* Prefix */}
        <span style={S.label}>Tên file (tuỳ chọn)</span>
        <input
          style={S.input}
          type="text"
          placeholder="Prefix tên file, để trống = tự đặt..."
          value={prefix}
          onChange={(e) => setPrefix(e.target.value)}
          disabled={busy}
          name="prefix"
        />

        <div style={S.divider} />

        {/* Media filter */}
        <span style={S.label}>Loại phương tiện</span>
        <div style={S.mediaGrid}>
          {MEDIA_OPTIONS.map((opt) => (
            <div
              key={opt.value}
              style={S.mediaOpt(filter === opt.value)}
              onClick={() => !busy && setFilter(opt.value)}
            >
              <span style={S.mediaIcon}>{opt.icon}</span>
              <span style={S.mediaLbl(filter === opt.value)}>{opt.label}</span>
              <span style={S.mediaSub}>{opt.sub}</span>
            </div>
          ))}
        </div>

        <div style={S.divider} />

        {/* Link */}
        <span style={S.label}>Link Telegram</span>

        <div style={S.row}>
          <input
            style={{ ...S.input, flex: 1 }}
            type="url"
            inputMode="url"
            placeholder="Dán link t.me/... vào đây..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={busy}
            onKeyDown={(e) => e.key === "Enter" && !busy && handleFetch()}
            name="targetURL"
          />
          <Btn
            onClick={handlePaste}
            disabled={busy}
            style={{ padding: "8px 12px" }}
            title="Paste"
          >
            <FcKindle style={{ fontSize: "16px" }} />
          </Btn>
          <Btn
            onClick={handlePaste}
            disabled={busy}
            style={{ padding: "8px 12px" }}
            title="History"
          >
            <FcList style={{ fontSize: "16px" }} />
          </Btn>
        </div>
        <Btn
          variant="primary"
          onClick={handleFetch}
          disabled={busy || !url.trim()}
        >
          {busy ? "⏳ Đang xử lý..." : "🔍 Phân tích link"}
        </Btn>
      </div>

      {/* File list */}
      {fileList.length > 0 && (
        <div style={S.card}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span style={S.label}>File tìm thấy ({fileList.length})</span>
            {fileList.length > 1 && (
              <Btn
                variant="primary"
                onClick={downloadAll}
                style={{
                  padding: "6px 12px",
                  fontSize: "11px",
                  display: "flex",
                  alignItems: "center",
                  gap: "5px",
                }}
              >
                <HiFolderDownload style={{ fontSize: "14px" }} /> Tải tất cả
              </Btn>
            )}
          </div>
          {fileList.map((file) => (
            <div key={file.index} style={S.fileItem}>
              <span
                style={{
                  fontSize: "18px",
                  color: "var(--text-dim)",
                }}
              >
                {file.ext === "mp4" ? <FcClapperboard /> : <FcPicture />}
              </span>
              <span style={S.fileExt}>{file.mimeType}</span>

              <span style={S.fileSize}>
                {file.size ? formatSize(file.size) : <i>None</i>}
              </span>
              <span style={S.fileDuration}>
                {file.duration ? formatDuration(file.duration) : <i>None</i>}
              </span>
              {file.done ? (
                <span
                  style={{
                    display: "flex",
                    gap: "5px",
                    fontSize: "16px",
                    fontWeight: "bold",
                    fontFamily: "'JetBrains Mono', monospace",
                  }}
                >
                  <button
                    style={{
                      backgroundColor: "#97b72b",
                      color: "#fff",
                      width: "max-content",
                      border: "none",
                      display: "flex",
                      alignItems: "center",
                      cursor: "pointer",
                      padding: "5px 7px",
                    }}
                  >
                    <HiCheck />
                  </button>
                  <button
                    style={{
                      backgroundColor: "#1f290a",
                      color: "#fff",
                      width: "max-content",
                      border: "none",
                      display: "flex",
                      alignItems: "center",
                      cursor: "pointer",
                      padding: "5px 7px",
                    }}
                    onClick={() => reDownload(file.index)}
                  >
                    <HiOutlineRefresh />
                  </button>
                </span>
              ) : file.downloading ? (
                <span
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-start",
                    gap: "3px",
                    fontWeight: "bold",
                    fontFamily: "'JetBrains Mono', monospace",
                    width: "10%",
                    height: "12px",
                  }}
                >
                  <small
                    style={{
                      color: "#333",
                      fontSize: "11px",
                    }}
                  >
                    {file.progress || 0}%
                  </small>
                  <span
                    style={{
                      width: `calc(${file.progress}%)`,
                      height: "100%",
                      backgroundColor: "var(--accent)",
                      borderRadius: "2px",
                    }}
                  ></span>
                </span>
              ) : (
                <Btn
                  variant="primary"
                  onClick={() => downloadFile(file)}
                  disabled={file.downloading}
                  style={{
                    padding: "5px 10px",
                    fontSize: "11px",
                    display: "flex",
                    alignItems: "center",
                    gap: "5px",
                  }}
                >
                  <HiOutlineDownload /> Tải
                </Btn>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Log */}
      <div style={S.logWrap}>
        <div style={S.logHeader}>
          <span style={S.logHeaderLabel}>📟 Console</span>
          <Btn
            onClick={() => clearLog()}
            style={{ fontSize: "10px", padding: "3px 8px" }}
          >
            Xoá
          </Btn>
        </div>
        <div style={S.log} ref={logRef}>
          {logs.map((l, i) => (
            <div key={i} style={S.logLine}>
              <span style={S.logTime}>{l.time}</span>
              <span style={S.logMsg(l.cls)}>{l.msg}</span>
            </div>
          ))}
        </div>
      </div>
      <div style={S.modal}></div>
    </div>
  );
}

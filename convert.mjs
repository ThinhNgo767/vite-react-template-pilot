import fs from "fs";
import path from "path";
import ts from "typescript";

// Đường dẫn thư mục chứa code React của bạn (dựa theo ảnh)
const TARGET_DIR = "./src/react-app";

function processDirectory(dir) {
  const files = fs.readdirSync(dir);

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      processDirectory(fullPath);
    } else if (file.endsWith(".ts") || file.endsWith(".tsx")) {
      // Bỏ qua file khai báo kiểu .d.ts và xóa luôn
      if (file.endsWith(".d.ts")) {
        fs.unlinkSync(fullPath);
        continue;
      }

      const content = fs.readFileSync(fullPath, "utf8");

      // Dùng TypeScript compiler gỡ bỏ toàn bộ type, giữ nguyên JSX và cú pháp mới
      const result = ts.transpileModule(content, {
        compilerOptions: {
          jsx: ts.JsxEmit.Preserve,
          target: ts.ScriptTarget.ESNext,
          module: ts.ModuleKind.ESNext,
        },
      });

      const newExt = file.endsWith(".tsx") ? ".jsx" : ".js";
      const newPath = fullPath.replace(/\.tsx?$/, newExt);

      // Chỉ ghi file mới nếu code sau khi dịch không bị rỗng (tránh tạo file rác từ file chỉ chứa interface/type)
      if (result.outputText.trim().length > 0) {
        fs.writeFileSync(newPath, result.outputText);
      }

      // Xóa file TS cũ
      fs.unlinkSync(fullPath);
      console.log(`Đã chuyển: ${fullPath} -> ${newPath}`);
    }
  }
}

processDirectory(TARGET_DIR);
console.log("Hoàn tất chuyển đổi!");

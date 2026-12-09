import * as fs from 'fs';
import * as path from 'path';
import { diskStorage } from 'multer';
import { v4 as uuidv4 } from 'uuid';

export function getUploadRoot(): string {
  const dir = path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), '..', 'storage', 'uploads'));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function createMulterOptions(subFolder: string) {
  return {
    storage: diskStorage({
      destination: (_req, _file, cb) => {
        const dest = path.join(getUploadRoot(), subFolder);
        fs.mkdirSync(dest, { recursive: true });
        cb(null, dest);
      },
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
        cb(null, `${uuidv4()}${ext}`);
      },
    }),
    limits: {
      fileSize: 5 * 1024 * 1024, // 5 MB
    },
  };
}

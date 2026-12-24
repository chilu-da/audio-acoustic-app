import { mountWorkbench } from './ui/Workbench';
import { AudioEngine } from './audio/AudioEngine';
import { UIController } from './ui/UIController';
import './style.css';

// アプリケーション初期化
async function initApp() {
  mountWorkbench();
  const audioEngine = new AudioEngine();
  await audioEngine.initialize();

  const uiController = new UIController(audioEngine);

  console.log('Audio Acoustic App initialized');

  // IPC通信のセットアップ (Electron環境のみ)
  if (typeof (window as any).require === 'function') {
    try {
      const { ipcRenderer } = (window as any).require('electron');
      const fs = (window as any).require('fs');
      const path = (window as any).require('path');

      // テーマ変更
      ipcRenderer.on('menu-change-theme', (_: any, theme: string) => {
        uiController.setTheme(theme);
      });

      // ファイルを開く
      ipcRenderer.on('menu-open-file-reply', (_: any, filePath: string) => {
        if (!filePath) return;
        try {
          const buffer = fs.readFileSync(filePath);
          const name = path.basename(filePath);
          // Fileオブジェクトを作成してUIControllerに渡す
          const file = new File([buffer], name, { type: 'audio/wav' }); // MIME type is guess, but OK
          uiController.handleFileSelect(file);
        } catch (e) {
          console.error('File load error:', e);
        }
      });

    } catch (e) {
      console.log('IPC setup skipped (not in electron?)', e);
    }
  }
}

// DOM読み込み完了後に初期化
document.addEventListener('DOMContentLoaded', initApp);

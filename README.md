# Audio Acoustic App

音声を読み込み、音の位置、10バンドEQ、コンプレッサー、ディレイ、リバーブを調整します。処理後の音声はWAVで書き出せます。

ブラウザ版とElectron版は、同じ編集画面を使用します。スライダーの右または下の数値欄から値を直接指定できます。

## 起動

Node.js（22.12以降の22系、または24系）とnpmが必要です。デスクトップ版は次のコマンドで起動します。

```sh
npm ci
npm run electron:dev
```

ブラウザで確認するなら `npm run dev` を実行し、表示されたURLを開きます。配布用のビルドは `npm run electron:build` です。

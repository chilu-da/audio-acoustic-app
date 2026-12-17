# Audio Acoustic App

EQで帯域を調整したり、リバーブやディレイをかけたりして、音の変化を聴き比べるアプリです。コンプレッサーと空間音響も試せます。

## 起動

Node.js（22.12以降の22系、または24系）とnpmが必要です。デスクトップ版は次のコマンドで起動します。

```sh
npm ci
npm run electron:dev
```

ブラウザで確認するなら `npm run dev` を実行し、表示されたURLを開きます。配布用のビルドは `npm run electron:build` です。配布物の動作や機種ごとの音声入出力は未検証です。

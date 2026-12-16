# Audio Acoustic App

イコライザー、リバーブ、ディレイ、コンプレッサー、空間音響を試せるElectronアプリです。

元プロジェクトは `Audio_Acoustic_App` のElectron・Vite版です。アプリ本体とエフェクトの実装はTypeScriptで構成されています。

## 制作状況

開発版。操作画面と音響処理があります。インストーラーの再ビルドと機種ごとの音声テストが残っています。

## 動作環境

Node.js 22 LTSまたは24 LTS、npm、Electronが動くデスクトップ環境。

## 実行方法

```sh
npm ci
npm run dev
```

表示されたURLをブラウザで開きます。Electronのウィンドウで起動するには `npm run electron:dev`、配布形式を作るには `npm run electron:build` を実行します。

## 制約と残作業

オーディオデバイスによる違い、入力形式とElectron配布物の検証が残っています。

import { defineConfig } from 'vite';

export default defineConfig({
    base: './', // 相対パスにして、Electronでファイルから読み込めるようにする
    build: {
        outDir: 'dist',
    },
});

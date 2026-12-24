import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [tailwindcss()],
    base: './', // 相対パスにして、Electronでファイルから読み込めるようにする
    build: {
        license: true,
        outDir: 'dist',
    },
});

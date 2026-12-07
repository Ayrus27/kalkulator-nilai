import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
    root: path.resolve('.vercel-build'),
    base: '/',
    plugins: [tailwindcss()],
    build: {
        outDir: path.resolve('dist'),
        emptyOutDir: true,
    },
});

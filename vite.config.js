import glsl from 'vite-plugin-glsl'
import { defineConfig } from 'vite'

export default defineConfig({
    root: 'sources',
    publicDir: '../public',
    // Relative paths, so the build also works from a sub-folder (GitHub Pages)
    base: './',
    server:
    {
        host: true
    },
    build:
    {
        outDir: '../dist',
        emptyOutDir: true,
        sourcemap: true
    },
    plugins: [glsl()]
})

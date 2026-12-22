import { defineConfig } from 'astro/config'
import galleryReview from './tools/gallery-review.mjs'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({site:'https://waasalaecoluxury.com',vite:{plugins:[tailwindcss(),galleryReview()]}})



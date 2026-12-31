import {defineConfig} from '@playwright/test'
export default defineConfig({
  testDir:'./tests',workers:1,timeout:35000,
  use:{baseURL:process.env.TEST_BASE_URL||'http://127.0.0.1:8000',viewport:{width:1440,height:900},
    launchOptions:process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{}},
  reporter:'list'
})

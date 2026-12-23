import {chromium} from 'playwright-core';
export async function openChromium() {
  return chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-first-run','--disable-background-networking','--disable-default-apps']})
}

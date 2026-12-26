#!/usr/bin/env bash
# install.sh <browser>...   Installs browsers for Playwright, and proves that each one starts.
#
# The machines of GitHub have all that Chromium needs, because they come with Chrome. So nothing is
# downloaded from the servers of Ubuntu for it: those are slow at times, and that broke a run before.
# Only a browser that does not start yet, such as WebKit, gets its system packages.
set -u

starts() {
  timeout 60 node -e "
    const [name] = process.argv.slice(1);
    require('@playwright/test')[name].launch().then(async (browser) => {
      const page = await browser.newPage();
      await page.setContent('<p>It works</p>');
      await browser.close();
    }).catch((error) => { console.error(String(error.message).split('\n')[0]); process.exit(1); });
  " "$1"
}

# Three tries. What runs as root has to be stopped as root: otherwise it goes on in the background,
# and every new try finds the package manager locked.
three_times() {
  for try in 1 2 3; do
    "$@" && return 0
    echo "::notice::Try $try did not work: $*"
    sleep $((try * 5))
  done
  return 1
}

browser_files() {
  timeout --kill-after=10 300 node_modules/.bin/playwright install "$@"
}

system_packages() {
  sudo dpkg --configure -a
  sudo env "PATH=$PATH" timeout --kill-after=20 420 node_modules/.bin/playwright install-deps "$@"
}

three_times browser_files "$@" || exit 1

missing=()
for browser in "$@"; do
  starts "$browser" || missing+=("$browser")
done
[ ${#missing[@]} = 0 ] && exit 0

# A connection that stands still is given up after 30 seconds and tried again. A slow one may go on.
sudo tee /etc/apt/apt.conf.d/99-forma-ui > /dev/null <<'APT'
Acquire::Retries "5";
Acquire::http::Timeout "30";
Acquire::https::Timeout "30";
DPkg::Lock::Timeout "120";
APT
three_times system_packages "${missing[@]}" || exit 1
for browser in "${missing[@]}"; do
  starts "$browser" || exit 1
done

const codeElement = document.getElementById("totp-code");
const remainingElement = document.getElementById("totp-remaining");
const statusElement = document.getElementById("totp-status");
let remaining = Number(remainingElement.textContent);
let currentCode = codeElement.textContent.replaceAll(" ", "");

function tickCountdown() {
  remaining -= 1;
  if (remaining < 1) remaining = 30;
  remainingElement.textContent = String(remaining);
}

async function syncAuthenticator() {
  try {
    const response = await fetch("/authenticator.json", { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const view = await response.json();
    if (view.code !== currentCode) {
      currentCode = view.code;
      codeElement.textContent = view.code.slice(0, 3) + " " + view.code.slice(3);
      remaining = view.remaining;
      remainingElement.textContent = String(remaining);
    }
    statusElement.textContent = "";
  } catch (error) {
    statusElement.textContent = "Gagal memperbarui kode. Periksa koneksi ke server.";
  }
}

syncAuthenticator();
setInterval(tickCountdown, 1000);
setInterval(syncAuthenticator, 1000);

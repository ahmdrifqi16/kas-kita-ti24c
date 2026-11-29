import { mountAppShell } from "../layouts/app-shell.js";
import { requireAuth } from "../guards/auth.guard.js";
import {
  deletePaymentDestination,
  deleteQrisImageByUrl,
  fetchAllDestinations,
  savePaymentDestination,
  uploadQrisImage,
} from "../services/members.service.js";
import { escapeHTML } from "../utils/formatters.js";
import { setButtonLoading } from "../utils/dom.js";
import { renderEmptyState, renderErrorState, renderLoadingState, showToast } from "../components/ui-states.js";
import { closeModal, openConfirmModal, openModal } from "../components/modal.js";

let currentProfile = null;
let contentContainer = null;
let allDestinations = [];

function openQrisPreviewModal(dest) {
  if (!dest?.qris_image_url) return;
  openModal({
    title: `QRIS — ${dest.provider_name}`,
    badge: dest.account_holder,
    maxWidthClass: "max-w-sm",
    bodyHtml: `
      <div class="space-y-3 text-center">
        <div class="bg-white border-2 border-ink rounded-lg p-3 inline-block mx-auto">
          <img
            src="${escapeHTML(dest.qris_image_url)}"
            alt="QRIS ${escapeHTML(dest.provider_name)}"
            class="w-64 h-64 object-contain mx-auto"
          />
        </div>
        <div class="text-xs text-brown space-y-1">
          <p class="font-bold text-ink">${escapeHTML(dest.account_holder)}</p>
          ${dest.account_number && dest.account_number !== "-" ? `<p class="font-mono">No. Rek / NMID: ${escapeHTML(dest.account_number)}</p>` : ""}
        </div>
      </div>
    `,
    footerHtml: `
      <button type="button" data-close-modal class="varsity-btn-neutral">Tutup</button>
    `,
  });
}

function openDestinationModal(dest = null) {
  const isEdit = Boolean(dest);
  let currentQrisUrl = dest?.qris_image_url || "";
  let selectedNewFile = null;
  let removeExistingQris = false;

  const modal = openModal({
    title: isEdit ? "Ubah Tujuan Transfer & QRIS" : "Tambah Tujuan Transfer / QRIS",
    badge: "REKENING & QRIS BENDAHARA",
    maxWidthClass: "max-w-lg",
    bodyHtml: `
      <form id="destination-form" novalidate class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label for="dest-provider" class="block font-display uppercase text-xs font-bold text-ink mb-1">
              Nama Bank / E-Wallet / QRIS *
            </label>
            <input
              id="dest-provider"
              type="text"
              value="${escapeHTML(dest?.provider_name || "")}"
              placeholder="Contoh: QRIS TI24C, DANA, SeaBank, BCA"
              class="varsity-input"
              required
            />
            <p id="err-dest-provider" class="hidden text-xs font-semibold text-champion-red mt-1"></p>
          </div>

          <div>
            <label for="dest-number" class="block font-display uppercase text-xs font-bold text-ink mb-1">
              Nomor Rekening / No. HP / NMID
            </label>
            <input
              id="dest-number"
              type="text"
              value="${escapeHTML(dest?.account_number === "-" ? "" : dest?.account_number || "")}"
              placeholder="Kosongkan jika khusus QRIS"
              class="varsity-input font-mono"
            />
          </div>
        </div>

        <div>
          <label for="dest-holder" class="block font-display uppercase text-xs font-bold text-ink mb-1">
            Nama Pemilik Rekening / Merchant *
          </label>
          <input
            id="dest-holder"
            type="text"
            value="${escapeHTML(dest?.account_holder || "")}"
            placeholder="Contoh: Ahmad Rifqi / KAS KELAS TI24C"
            class="varsity-input"
            required
          />
          <p id="err-dest-holder" class="hidden text-xs font-semibold text-champion-red mt-1"></p>
        </div>

        <!-- Upload / Ganti Gambar QR QRIS -->
        <div class="p-3 bg-parchment/70 border-2 border-ink rounded-lg space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div>
              <label for="dest-qris-file" class="block font-display uppercase text-xs font-bold text-ink">
                Kode QR QRIS (Opsional)
              </label>
              <p class="text-[11px] text-brown">
                Unggah gambar QRIS (JPG, PNG, WEBP, maks. 5 MB). Anda dapat menggantinya kapan saja.
              </p>
            </div>
            <button
              type="button"
              id="remove-qris-btn"
              class="${currentQrisUrl ? "" : "hidden"} varsity-btn-primary py-1 px-2.5 text-xs shrink-0"
            >
              Hapus QR
            </button>
          </div>

          <input
            id="dest-qris-file"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            class="varsity-input py-1.5 text-xs bg-cream"
          />

          <div id="qris-preview-wrapper" class="${currentQrisUrl ? "" : "hidden"} text-center pt-1">
            <div class="inline-block bg-white border-2 border-ink rounded-lg p-2">
              <img
                id="qris-preview-img"
                src="${escapeHTML(currentQrisUrl)}"
                alt="Pratinjau QRIS"
                class="w-40 h-40 object-contain mx-auto"
              />
            </div>
            <p id="qris-preview-caption" class="text-[11px] text-brown mt-1">
              ${currentQrisUrl ? "QRIS aktif saat ini" : ""}
            </p>
          </div>
        </div>

        <div>
          <label for="dest-instructions" class="block font-display uppercase text-xs font-bold text-ink mb-1">
            Instruksi Pembayaran (Opsional)
          </label>
          <textarea
            id="dest-instructions"
            rows="2"
            placeholder="Contoh: Scan QRIS di atas atau transfer ke nomor rekening, lalu unggah bukti transfer."
            class="varsity-input"
          >${escapeHTML(dest?.instructions || "")}</textarea>
        </div>

        <label class="inline-flex items-center gap-2 cursor-pointer select-none">
          <input
            id="dest-active"
            type="checkbox"
            class="w-4 h-4 accent-olive"
            ${!dest || dest.is_active ? "checked" : ""}
          />
          <span class="text-xs font-bold text-ink">Tampilkan sebagai tujuan pembayaran aktif di form anggota</span>
        </label>
      </form>
    `,
    footerHtml: `
      <button type="button" data-close-modal class="varsity-btn-neutral">Batal</button>
      <button type="submit" form="destination-form" id="save-dest-btn" class="varsity-btn-secondary">
        ${isEdit ? "Simpan Perubahan" : "Simpan Tujuan"}
      </button>
    `,
  });

  const fileInput = modal.querySelector("#dest-qris-file");
  const previewWrapper = modal.querySelector("#qris-preview-wrapper");
  const previewImg = modal.querySelector("#qris-preview-img");
  const previewCaption = modal.querySelector("#qris-preview-caption");
  const removeQrisBtn = modal.querySelector("#remove-qris-btn");

  fileInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      showToast("Format file harus JPG, PNG, atau WEBP.", "error");
      fileInput.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast("Ukuran gambar QRIS maksimal 5 MB.", "error");
      fileInput.value = "";
      return;
    }

    selectedNewFile = file;
    removeExistingQris = false;
    previewImg.src = URL.createObjectURL(file);
    previewCaption.textContent = `File baru dipilih: ${file.name}`;
    previewWrapper.classList.remove("hidden");
    removeQrisBtn.classList.remove("hidden");
  });

  removeQrisBtn.addEventListener("click", () => {
    selectedNewFile = null;
    fileInput.value = "";
    if (currentQrisUrl) {
      removeExistingQris = true;
    }
    previewImg.src = "";
    previewWrapper.classList.add("hidden");
    removeQrisBtn.classList.add("hidden");
  });

  modal.querySelector("#destination-form").addEventListener("submit", async (e) => {
    e.preventDefault();

    const providerName = modal.querySelector("#dest-provider").value.trim();
    const accountNumber = modal.querySelector("#dest-number").value.trim();
    const accountHolder = modal.querySelector("#dest-holder").value.trim();
    const instructions = modal.querySelector("#dest-instructions").value.trim();
    const isActive = modal.querySelector("#dest-active").checked;

    const errProvider = modal.querySelector("#err-dest-provider");
    const errHolder = modal.querySelector("#err-dest-holder");

    errProvider.classList.toggle("hidden", Boolean(providerName));
    if (!providerName) errProvider.textContent = "Nama bank / e-wallet / QRIS wajib diisi.";

    errHolder.classList.toggle("hidden", Boolean(accountHolder));
    if (!accountHolder) errHolder.textContent = "Nama pemilik rekening / merchant wajib diisi.";

    if (!providerName || !accountHolder) return;

    const btn = modal.querySelector("#save-dest-btn");
    setButtonLoading(btn, true, "Menyimpan...");

    try {
      let finalQrisUrl = removeExistingQris ? null : currentQrisUrl || null;
      const oldUrlToDelete = (selectedNewFile || removeExistingQris) && currentQrisUrl ? currentQrisUrl : null;

      if (selectedNewFile) {
        finalQrisUrl = await uploadQrisImage(selectedNewFile);
      }

      await savePaymentDestination({
        id: dest?.id || null,
        providerName,
        accountNumber: accountNumber || "-",
        accountHolder,
        instructions,
        isActive,
        qrisImageUrl: finalQrisUrl,
      });

      if (oldUrlToDelete) {
        await deleteQrisImageByUrl(oldUrlToDelete);
      }

      showToast(
        isEdit ? `Tujuan pembayaran ${providerName} berhasil diperbarui.` : `Tujuan pembayaran ${providerName} berhasil ditambahkan.`,
        "success",
      );
      closeModal();
      await loadDestinationsData();
    } catch (err) {
      showToast(err.message || "Gagal menyimpan tujuan pembayaran.", "error");
      setButtonLoading(btn, false);
    }
  });
}

function renderPage() {
  const cardsHtml = allDestinations
    .map((d) => {
      const hasAccountNumber = d.account_number && d.account_number !== "-";
      return `
        <article class="varsity-card-light p-5 flex flex-col justify-between gap-4">
          <div class="space-y-3">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="flex flex-wrap items-center gap-1.5 mb-1">
                  <span class="varsity-badge ${d.is_active ? "bg-olive text-cream" : "bg-brown text-cream"}">
                    ${d.is_active ? "AKTIF" : "NONAKTIF"}
                  </span>
                  ${d.qris_image_url ? '<span class="varsity-badge bg-gold text-ink">QRIS TERSEDIA</span>' : ""}
                </div>
                <h3 class="text-lg font-bold uppercase text-ink">${escapeHTML(d.provider_name)}</h3>
                <p class="text-xs text-brown">Atas Nama: <strong class="text-ink">${escapeHTML(d.account_holder)}</strong></p>
              </div>
            </div>

            ${
              hasAccountNumber
                ? `
              <div class="p-2.5 bg-parchment border border-ink rounded flex items-center justify-between gap-2">
                <div>
                  <span class="block text-[10px] uppercase font-bold text-brown">Nomor Rekening / No. HP</span>
                  <span class="font-mono text-sm font-bold text-ink">${escapeHTML(d.account_number)}</span>
                </div>
                <button type="button" data-copy-number="${escapeHTML(d.account_number)}" class="varsity-btn-neutral py-1 px-2.5 text-xs">
                  Salin
                </button>
              </div>
              `
                : ""
            }

            ${
              d.qris_image_url
                ? `
              <div class="p-3 bg-white border-2 border-ink rounded-lg text-center space-y-2">
                <img
                  src="${escapeHTML(d.qris_image_url)}"
                  alt="QRIS ${escapeHTML(d.provider_name)}"
                  class="w-36 h-36 object-contain mx-auto"
                />
                <button type="button" data-preview-qris="${d.id}" class="varsity-btn-neutral py-1 px-3 text-xs">
                  Perbesar QRIS
                </button>
              </div>
              `
                : ""
            }

            ${d.instructions ? `<p class="text-xs text-brown bg-cream/80 p-2.5 rounded border border-ink/20">${escapeHTML(d.instructions)}</p>` : ""}
          </div>

          <div class="pt-3 border-t-2 border-ink/15 flex flex-wrap items-center justify-end gap-2">
            <button type="button" data-edit-dest="${d.id}" class="varsity-btn-secondary py-1.5 px-3 text-xs">
              Edit / Ganti QR
            </button>
            <button type="button" data-toggle-dest="${d.id}" class="varsity-btn-neutral py-1.5 px-3 text-xs">
              ${d.is_active ? "Nonaktifkan" : "Aktifkan"}
            </button>
            <button type="button" data-delete-dest="${d.id}" class="varsity-btn-primary py-1.5 px-2.5 text-xs">
              Hapus
            </button>
          </div>
        </article>
      `;
    })
    .join("");

  contentContainer.innerHTML = `
    <section class="varsity-panel-dark p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 varsity-stitch-light">
      <div class="space-y-1">
        <span class="varsity-badge bg-gold text-ink">PENGATURAN KAS</span>
        <h2 class="text-xl font-bold uppercase text-cream">Rekening Bank, E-Wallet, & Kode QRIS</h2>
        <p class="text-xs sm:text-sm text-parchment">
          Atur nomor rekening maupun unggah/ganti gambar QR QRIS resmi yang akan ditampilkan pada menu Bayar Kas anggota.
        </p>
      </div>
      <button id="add-dest-btn" type="button" class="varsity-btn-primary shrink-0">
        + Tambah Rekening / QRIS
      </button>
    </section>

    ${
      allDestinations.length === 0
        ? renderEmptyState({
            title: "Belum Ada Tujuan Transfer / QRIS",
            description: 'Klik "+ Tambah Rekening / QRIS" di atas untuk menambahkan nomor rekening atau kode QRIS kelas.',
          })
        : `<section class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">${cardsHtml}</section>`
    }
  `;

  document.getElementById("add-dest-btn")?.addEventListener("click", () => openDestinationModal());

  contentContainer.querySelectorAll("[data-copy-number]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copyNumber);
        showToast("Nomor rekening berhasil disalin!", "success");
      } catch {
        showToast("Gagal menyalin nomor rekening.", "error");
      }
    });
  });

  contentContainer.querySelectorAll("[data-preview-qris]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const d = allDestinations.find((item) => item.id === btn.dataset.previewQris);
      if (d) openQrisPreviewModal(d);
    });
  });

  contentContainer.querySelectorAll("[data-edit-dest]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const d = allDestinations.find((item) => item.id === btn.dataset.editDest);
      if (d) openDestinationModal(d);
    });
  });

  contentContainer.querySelectorAll("[data-toggle-dest]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const d = allDestinations.find((item) => item.id === btn.dataset.toggleDest);
      if (!d) return;

      const nextActive = !d.is_active;
      try {
        await savePaymentDestination({
          id: d.id,
          providerName: d.provider_name,
          accountNumber: d.account_number,
          accountHolder: d.account_holder,
          instructions: d.instructions || "",
          isActive: nextActive,
          qrisImageUrl: d.qris_image_url || null,
        });
        showToast(`${d.provider_name} berhasil ${nextActive ? "diaktifkan" : "dinonaktifkan"}.`, "success");
        await loadDestinationsData();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });

  contentContainer.querySelectorAll("[data-delete-dest]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const d = allDestinations.find((item) => item.id === btn.dataset.deleteDest);
      if (!d) return;

      const ok = await openConfirmModal({
        title: "Hapus Tujuan Pembayaran",
        message: `Hapus tujuan pembayaran "${d.provider_name}"? Jika sudah pernah dipakai transaksi anggota, gunakan tombol Nonaktifkan.`,
        confirmLabel: "Ya, Hapus",
        variant: "danger",
      });
      if (!ok) return;

      try {
        await deletePaymentDestination(d);
        showToast(`Tujuan pembayaran ${d.provider_name} berhasil dihapus.`, "success");
        await loadDestinationsData();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });
}

async function loadDestinationsData() {
  contentContainer.innerHTML = renderLoadingState("Memuat pengaturan rekening & QRIS...");
  try {
    allDestinations = await fetchAllDestinations();
    renderPage();
  } catch (err) {
    contentContainer.innerHTML = renderErrorState({
      title: "Gagal Memuat Pengaturan",
      message: err.message,
      retryId: "retry-settings-btn",
    });
    document.getElementById("retry-settings-btn")?.addEventListener("click", loadDestinationsData);
  }
}

async function init() {
  const auth = await requireAuth(["bendahara"]);
  if (!auth) return;
  currentProfile = auth.profile;
  contentContainer = mountAppShell({
    profile: currentProfile,
    activeMenuId: "settings",
    pageTitle: "Pengaturan Tujuan Transfer",
    pageSubtitle: "Kelola rekening bank, e-wallet, & kode QR QRIS kelas",
  });
  await loadDestinationsData();
}

init();

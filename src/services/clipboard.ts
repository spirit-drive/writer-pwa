// Копирование текста в буфер обмена с сохранением форматирования (text/html).
// Это даёт нам нормальную вставку в Word/Docx и Google Docs.

export const copyAsHtml = async (html: string, plain: string): Promise<boolean> => {
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      const blobHtml = new Blob([html], { type: 'text/html' });
      const blobText = new Blob([plain], { type: 'text/plain' });
      await navigator.clipboard.write([
        new ClipboardItem({ 'text/html': blobHtml, 'text/plain': blobText }),
      ]);
      return true;
    } catch {
      // упадём в fallback ниже
    }
  }
  // Fallback: невидимый contenteditable + execCommand('copy')
  const div = document.createElement('div');
  div.contentEditable = 'true';
  div.style.position = 'fixed';
  div.style.left = '-9999px';
  div.style.top = '0';
  div.innerHTML = html;
  document.body.appendChild(div);
  const range = document.createRange();
  range.selectNodeContents(div);
  const sel = window.getSelection();
  if (!sel) {
    document.body.removeChild(div);
    return false;
  }
  sel.removeAllRanges();
  sel.addRange(range);
  let ok: boolean;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  sel.removeAllRanges();
  document.body.removeChild(div);
  return ok;
};

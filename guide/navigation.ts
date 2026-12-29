// ゲームから別タブで開いたときは、セーブを共有する新規プレイを二重に起動しない。
if (new URLSearchParams(location.search).get('from') === 'game') {
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    const url = new URL(a.href)
    if (url.origin === location.origin && url.pathname.endsWith('.html')) {
      url.searchParams.set('from', 'game')
      a.href = url.href
    }
  }
  for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-play]')) {
    const button = document.createElement('button')
    button.className = link.className
    button.textContent = 'ゲームに戻る'
    button.addEventListener('click', () => {
      window.close()
      button.textContent = '元のタブで続けられます'
    })
    link.replaceWith(button)
  }
}

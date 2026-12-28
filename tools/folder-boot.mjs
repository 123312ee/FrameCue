// Embedded as a classic script in the offline folder. Local file origins
// often reject fetch() for siblings, but support classic script resources.
export async function openFolder(groups, application) {
  const progress = document.getElementById('folder-progress')
  const message = document.getElementById('folder-message')
  const retry = document.getElementById('folder-retry')
  const load = (file) =>
    new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.onload = () => {
        const batch = script.frameCueData
        script.remove()
        resolve(batch)
      }
      script.onerror = () => {
        script.remove()
        reject(new Error('Local resource unavailable'))
      }
      script.src = './FrameCue-data/' + file
      document.head.append(script)
    })
  let failed = false
  const showProgress = (count) => {
    if (failed) return
    progress.value = count
    message.textContent =
      count === groups.length ? '正在打开创作台…' : '正在读取离线素材 · ' + count + ' / ' + groups.length
  }
  progress.max = groups.length + 1
  showProgress(0)
  try {
    // Two in flight lets the browser paint between batches without retaining
    // a second copy of all images in memory.
    let next = 0
    let done = 0
    async function processGroup() {
      while (next < groups.length) {
        const [name, files] = groups[next++]
        const batch = await load(name)
        if (failed) return
        if (!Array.isArray(batch) || batch.length !== files.length) throw Error('Incomplete data')
        files.forEach(([path, length], i) => {
          if (typeof batch[i] !== 'string' || batch[i].length !== length) throw Error('Invalid data')
          const block = document.createElement('script')
          block.type = 'application/octet-stream'
          block.dataset.pack = path
          block.textContent = batch[i]
          document.body.append(block)
        })
        showProgress(++done)
      }
    }
    await Promise.all([processGroup(), processGroup()])
    await load(application)
    if (!document.querySelector('#app .topline')) throw Error('Startup failed')
  } catch {
    failed = true
    progress.hidden = true
    message.setAttribute('role', 'alert')
    message.textContent =
      '未能加载离线工作台。请完整解压 ZIP，保持 HTML 和 FrameCue-data 文件夹在一起。若浏览器限制本地脚本，请改用已部署的网站。'
    retry.hidden = false
    retry.onclick = () => location.reload()
  }
}

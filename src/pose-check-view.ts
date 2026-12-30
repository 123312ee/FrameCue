import { saveData } from './assets.ts'
import { comparePose } from './pose-check.ts'
import type { PoseDocument } from './skeleton.ts'
import { measureResult } from './vision.ts'

export const checkPanel =
  '<div class="pose-metrics"><button type="button" class="secondary" id="poseCheck">核对生成姿态</button>' +
  '<button type="button" class="plain" id="poseReport" hidden>下载关节对照 JSON</button>' +
  '<span role="status">在本机对照肩、肘、腕、髋、膝和踝，不会上传图片。</span></div>'

export function bindComparison(root: HTMLElement, map: PoseDocument) {
  const original = root.querySelector<HTMLImageElement>('.result')!
  const status = root.querySelector<HTMLElement>('.pose-metrics span')!
  const start = root.querySelector<HTMLButtonElement>('#poseCheck')!
  const download = root.querySelector<HTMLButtonElement>('#poseReport')!
  const overlay = root.querySelector<HTMLCanvasElement>('.result-stage canvas')!
  let analysed = false
  start.onclick = async () => {
    if (analysed) {
      overlay.hidden = !overlay.hidden
      start.textContent = overlay.hidden ? '显示对照' : '隐藏对照'
      return
    }
    start.disabled = true
    status.textContent = '正在本机检测可见关节…'
    try {
      const people = await measureResult(original)
      if (!original.isConnected || !root.closest('dialog')?.open) return
      const { naturalWidth: w, naturalHeight: h } = original
      const out = comparePose(map, people, w, h)
      overlay.width = w
      overlay.height = h
      const p = overlay.getContext('2d')!,
        k = Math.max(1, Math.min(w, h) / 450)
      p.lineWidth = 2 * k
      p.shadowColor = '#000'
      p.shadowBlur = 3 * k
      for (const {
        target: [x, y],
        observed: [u, v],
        short_edge_fraction: d,
      } of out.points) {
        p.strokeStyle = p.fillStyle = d < 0.05 ? '#41ece4' : '#ffb44b'
        p.beginPath()
        p.moveTo(x, y)
        p.lineTo(u, v)
        p.stroke()
        p.beginPath()
        p.arc(u, v, 3.2 * k, 0, Math.PI * 2)
        p.fill()
        p.strokeStyle = 'white'
        p.beginPath()
        p.arc(x, y, 6 * k, 0, Math.PI * 2)
        p.stroke()
      }
      const worst = out.points
        .slice(0, 2)
        .map((i) => i.name + ' ' + i.distance_px.toFixed(1) + ' px')
        .join('、')
      status.textContent =
        '共 ' +
        out.points.length +
        ' 个关节可比，' +
        out.within_5pct +
        ' 个偏差小于画面短边的 5%。偏差最大的是' +
        worst +
        '。白圈代表参考位置，实心点代表生成图估计值，橙色表示需要复核。仅比较可见点，检测误差也会影响数值。'
      start.textContent = '隐藏对照'
      analysed = true
      overlay.hidden = download.hidden = false
      download.onclick = () =>
        saveData(JSON.stringify(out, null, 2), 'application/json', 'FrameCue-pose-check.json')
    } catch (e) {
      status.textContent = e instanceof Error ? e.message : '姿势检测失败，请检查本机模型。'
    } finally {
      start.disabled = false
    }
  }
}

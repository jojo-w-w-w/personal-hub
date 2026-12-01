/**
 * 知识库骨架屏：对齐 KbPage 首屏
 * （标题 + 公开/私有分段开关 → 搜索与标签筛选 → 文章卡片瀑布）。
 */
export default function KbLoading() {
  return (
    <div className="space-y-3.5" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">正在加载知识库与复盘…</span>

      {/* 标题 + 公开/私有切换 + 写文章 */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="mr-auto min-w-0">
          <div className="skeleton h-6 w-40 motion-reduce:animate-none" />
          <div className="skeleton mt-2 h-3 w-72 max-w-full motion-reduce:animate-none" />
        </div>
        <div className="skeleton h-9 w-36 rounded-lg motion-reduce:animate-none" />
        <div className="skeleton h-9 w-24 rounded-lg motion-reduce:animate-none" />
      </div>

      {/* 搜索框 + 进度筛选 */}
      <div className="space-y-2">
        <div className="skeleton h-10 w-full rounded-xl motion-reduce:animate-none" />
        <div className="flex flex-wrap gap-1.5">
          {[64, 72, 72, 56].map((w, i) => (
            <div
              key={i}
              className="skeleton h-7 rounded-full motion-reduce:animate-none"
              style={{ width: `${w}px` }}
            />
          ))}
        </div>
      </div>

      {/* 文章卡片 */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="glass-card space-y-2.5 p-3.5">
            <div className="flex items-center gap-2">
              <div className="skeleton h-5 w-16 rounded-full motion-reduce:animate-none" />
              <div className="skeleton ml-auto h-3 w-12 motion-reduce:animate-none" />
            </div>
            <div className="skeleton h-4 w-4/5 motion-reduce:animate-none" />
            <div className="skeleton h-3 w-full motion-reduce:animate-none" />
            <div className="skeleton h-3 w-11/12 motion-reduce:animate-none" />
            <div className="flex items-center gap-2 pt-1">
              <div className="skeleton h-3 w-14 motion-reduce:animate-none" />
              <div className="skeleton h-3 w-10 motion-reduce:animate-none" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * AI 工具箱骨架屏：对齐 WorkflowsPage 首屏
 * （标题 + 新增工具 → 搜索与分类筛选 → 工具卡片网格）。
 */
export default function WorkflowsLoading() {
  return (
    <div className="space-y-3.5" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">正在加载 AI 工具箱…</span>

      {/* 标题 + 新增工具 */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="mr-auto min-w-0">
          <div className="skeleton h-6 w-32 motion-reduce:animate-none" />
          <div className="skeleton mt-2 h-3 w-64 max-w-full motion-reduce:animate-none" />
        </div>
        <div className="skeleton h-9 w-24 rounded-lg motion-reduce:animate-none" />
      </div>

      {/* 搜索 + 分类筛选 */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="skeleton h-10 w-full rounded-xl motion-reduce:animate-none" />
        <div className="flex flex-wrap gap-1.5">
          {[56, 72, 64, 56, 64].map((w, i) => (
            <div
              key={i}
              className="skeleton h-9 rounded-full motion-reduce:animate-none"
              style={{ width: `${w}px` }}
            />
          ))}
        </div>
      </div>

      {/* 工具卡片 */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="glass-card space-y-2.5 p-3.5">
            <div className="flex items-center gap-2">
              <div className="skeleton size-7 rounded-lg motion-reduce:animate-none" />
              <div className="skeleton h-4 w-2/5 motion-reduce:animate-none" />
              <div className="skeleton ml-auto h-5 w-12 rounded-full motion-reduce:animate-none" />
            </div>
            <div className="skeleton h-3 w-full motion-reduce:animate-none" />
            <div className="skeleton h-3 w-4/5 motion-reduce:animate-none" />
            <div className="flex items-center gap-1.5 pt-1">
              <div className="skeleton h-5 w-14 rounded-full motion-reduce:animate-none" />
              <div className="skeleton h-5 w-12 rounded-full motion-reduce:animate-none" />
              <div className="skeleton ml-auto h-7 w-16 rounded-lg motion-reduce:animate-none" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

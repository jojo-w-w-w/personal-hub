/**
 * 待办工作台骨架屏：形状对齐 TasksWorkbench 的首屏结构
 * （统计条 → AI 收集箱快捷条 → 今日聚焦 Top 3 → 截止日看板），
 * 切页瞬间先出骨架，数据到达后由真实组件替换。
 */
export default function DashboardLoading() {
  return (
    <div className="space-y-3.5" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">正在加载待办工作台…</span>

      {/* 标题 + 数据源 / 记待办 */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="mr-auto min-w-0">
          <div className="skeleton h-6 w-36 motion-reduce:animate-none" />
          <div className="skeleton mt-2 h-3 w-64 max-w-full motion-reduce:animate-none" />
        </div>
        <div className="skeleton h-9 w-20 rounded-lg motion-reduce:animate-none" />
        <div className="skeleton h-9 w-24 rounded-lg motion-reduce:animate-none" />
      </div>

      {/* 三格统计 */}
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="glass-card p-3">
            <div className="skeleton h-2.5 w-14 motion-reduce:animate-none" />
            <div className="skeleton mt-2 h-6 w-10 motion-reduce:animate-none" />
          </div>
        ))}
      </div>

      {/* AI 收集箱（默认折叠的单行快捷条） */}
      <div className="glass-card flex items-center gap-3 p-2.5">
        <div className="skeleton size-7 shrink-0 rounded-full motion-reduce:animate-none" />
        <div className="skeleton h-3.5 flex-1 motion-reduce:animate-none" />
        <div className="skeleton h-7 w-16 shrink-0 rounded-lg motion-reduce:animate-none" />
      </div>

      {/* 今日聚焦 Top 3 */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="glass-card space-y-2 p-3">
            <div className="skeleton h-2.5 w-16 motion-reduce:animate-none" />
            <div className="skeleton h-4 w-full motion-reduce:animate-none" />
            <div className="skeleton h-3 w-2/3 motion-reduce:animate-none" />
          </div>
        ))}
      </div>

      {/* 截止日看板 */}
      <div className="glass-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="skeleton h-5 w-20 motion-reduce:animate-none" />
          <div className="ml-auto skeleton h-8 w-32 rounded-lg motion-reduce:animate-none" />
          <div className="skeleton h-8 w-20 rounded-lg motion-reduce:animate-none" />
        </div>
        <div className="mt-3 space-y-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] p-2.5">
              <div className="skeleton size-4 shrink-0 rounded motion-reduce:animate-none" />
              <div className="skeleton h-3.5 flex-1 motion-reduce:animate-none" />
              <div className="skeleton h-5 w-14 shrink-0 rounded-full motion-reduce:animate-none" />
              <div className="skeleton hidden h-3 w-16 shrink-0 sm:block motion-reduce:animate-none" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

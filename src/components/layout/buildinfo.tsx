type BuildInfoFooterProps = {
  className?: string
}

const buildInfo = __BUILD_INFO__

export function BuildInfoFooter({ className = '' }: BuildInfoFooterProps) {
  const hasCommit = buildInfo.commit.length > 0 && buildInfo.commit !== 'unknown'
  return (
    <footer
      className={`text-app-muted border-app-line flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs ${className}`}
    >
      <div className="font-mono tabular-nums">
        {hasCommit ? (
          <>
            <span>{buildInfo.commit}</span>
            <span className="mx-1.5">·</span>
          </>
        ) : null}
        <span>{buildInfo.builtAt}</span>
        <span className="mx-1.5">·</span>
        <span>Bun {buildInfo.bunVersion}</span>
      </div>
      <div>© 2026 Arteric NET</div>
    </footer>
  )
}

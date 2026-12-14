import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { ConnectionStatus } from "@/lib/types"
import { cn } from "@/lib/utils"

interface ConnectionPillProps {
  status: ConnectionStatus
  latency: number | null
}

const LABEL: Record<ConnectionStatus, string> = {
  connected: "Connected",
  connecting: "Connecting",
  disconnected: "Connection lost",
}

const VARIANT: Record<ConnectionStatus, "success" | "warning" | "destructive"> = {
  connected: "success",
  connecting: "warning",
  disconnected: "destructive",
}

const DOT: Record<ConnectionStatus, string> = {
  connected: "bg-success",
  connecting: "bg-warning animate-pulse",
  disconnected: "bg-danger",
}

/** Connection state pill; the measured latency lives in its tooltip (hover or keyboard focus). */
export function ConnectionPill({ status, latency }: ConnectionPillProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="status"
          tabIndex={0}
          className="inline-flex min-h-11 items-center rounded-full md:min-h-0"
        >
          <Badge variant={VARIANT[status]} className="gap-2 px-3 py-1 text-sm">
            <span className={cn("h-2 w-2 rounded-full", DOT[status])} aria-hidden="true" />
            {LABEL[status]}
          </Badge>
        </span>
      </TooltipTrigger>
      <TooltipContent>
        {latency !== null ? `Latency ~${latency} ms` : "Latency not measured yet"}
      </TooltipContent>
    </Tooltip>
  )
}

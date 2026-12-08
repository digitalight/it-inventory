"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { FileSignature, Download, Monitor, X, RefreshCw, Check, AlertTriangle } from "lucide-react"
import { toast } from "sonner"
import {
  requestAgreementAction,
  sendToKioskAction,
  cancelAgreementAction,
  retryDeliveryAction,
} from "@/app/laptops/agreement-actions"

export interface AgreementView {
  id: string
  status: string
  createdAt: string
  signedAt: string | null
  requestedBy: string | null
  onKiosk: boolean
  staffName: string
  documents: { name: string; fileName: string }[]
  emailSent: boolean
  sharepointUploaded: boolean
  sharepointUrl: string | null
  lastError: string | null
}

interface AgreementPanelProps {
  laptopId: string
  assigned: boolean
  integrationReady: boolean
  mailEnabled: boolean
  sharepointEnabled: boolean
  agreements: AgreementView[]
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })

export function AgreementPanel({
  laptopId,
  assigned,
  integrationReady,
  mailEnabled,
  sharepointEnabled,
  agreements,
}: AgreementPanelProps) {
  const [pending, startTransition] = useTransition()
  const [busyId, setBusyId] = useState<string | null>(null)

  const hasPending = agreements.some((a) => a.status === "Pending")

  const run = (id: string | null, fn: () => Promise<{ error?: string; success?: boolean }>, ok: string) => {
    setBusyId(id)
    startTransition(async () => {
      const result = await fn()
      if (result.error) toast.error(result.error)
      else toast.success(ok)
      setBusyId(null)
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileSignature className="h-5 w-5" />
          Agreements
        </CardTitle>
        <CardDescription>Laptop agreement and acceptable use policy signatures</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!integrationReady && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
            Document signing is not configured yet. An administrator can set it up under Settings.
          </p>
        )}

        {integrationReady && assigned && !hasPending && (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={pending}
              onClick={() => run(null, () => requestAgreementAction(laptopId, true), "Sent to the signing kiosk")}
            >
              <Monitor className="mr-2 h-4 w-4" />
              Request signatures (kiosk)
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => run(null, () => requestAgreementAction(laptopId, false), "Signing request created")}
            >
              Create only
            </Button>
          </div>
        )}
        {integrationReady && !assigned && (
          <p className="text-xs text-gray-500">Assign this laptop to a member of staff to request signatures.</p>
        )}

        {agreements.length === 0 && <p className="text-sm text-gray-500">No agreements yet.</p>}

        {agreements.map((a) => (
          <div key={a.id} className="rounded border p-3 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium">{a.staffName}</span>
              <Badge variant={a.status === "Signed" ? "default" : a.status === "Cancelled" ? "outline" : "secondary"}>
                {a.status}
                {a.status === "Pending" && a.onKiosk ? " (on kiosk)" : ""}
              </Badge>
            </div>
            <p className="text-xs text-gray-500">
              Requested {fmt(a.createdAt)}
              {a.requestedBy ? ` by ${a.requestedBy}` : ""}
              {a.signedAt ? ` · Signed ${fmt(a.signedAt)}` : ""}
            </p>

            {a.status === "Pending" && (
              <div className="flex flex-wrap gap-2">
                {!a.onKiosk && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => run(a.id, () => sendToKioskAction(a.id), "Sent to the signing kiosk")}
                  >
                    <Monitor className="mr-2 h-4 w-4" />
                    Send to kiosk
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() => run(a.id, () => cancelAgreementAction(a.id), "Request cancelled")}
                >
                  <X className="mr-2 h-4 w-4" />
                  Cancel
                </Button>
              </div>
            )}

            {a.status === "Signed" && (
              <>
                <ul className="space-y-1">
                  {a.documents.map((d) => (
                    <li key={d.fileName}>
                      <a
                        className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                        href={`/api/agreements/${a.id}/download?file=${encodeURIComponent(d.fileName)}`}
                      >
                        <Download className="h-3 w-3" />
                        {d.name}
                      </a>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-3 text-xs text-gray-600">
                  {mailEnabled && (
                    <span className="inline-flex items-center gap-1">
                      {a.emailSent ? <Check className="h-3 w-3 text-green-600" /> : <AlertTriangle className="h-3 w-3 text-amber-600" />}
                      Emailed to staff
                    </span>
                  )}
                  {sharepointEnabled && (
                    <span className="inline-flex items-center gap-1">
                      {a.sharepointUploaded ? <Check className="h-3 w-3 text-green-600" /> : <AlertTriangle className="h-3 w-3 text-amber-600" />}
                      {a.sharepointUrl ? (
                        <a className="text-blue-600 hover:underline" href={a.sharepointUrl} target="_blank" rel="noreferrer">
                          Saved to SharePoint
                        </a>
                      ) : (
                        "Saved to SharePoint"
                      )}
                    </span>
                  )}
                </div>
                {a.lastError && (
                  <div className="space-y-2">
                    <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2 break-words">{a.lastError}</p>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending && busyId === a.id}
                      onClick={() => run(a.id, () => retryDeliveryAction(a.id), "Delivery completed")}
                    >
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Retry delivery
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

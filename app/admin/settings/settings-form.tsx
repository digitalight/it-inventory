'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'
import {
  generateKioskTokenAction,
  saveSettings,
  testDocuSealAction,
  testMailAction,
  testSharePointAction,
} from './actions'

type Source = 'database' | 'environment' | 'default' | 'unset'

interface Props {
  values: Record<string, string>
  sources: Record<string, Source>
  encryptionConfigured: boolean
  kioskConfigured: boolean
}

function Field({
  name,
  label,
  help,
  values,
  sources,
  secret,
  placeholder,
}: {
  name: string
  label: string
  help?: string
  values: Record<string, string>
  sources: Record<string, Source>
  secret?: boolean
  placeholder?: string
}) {
  const source = sources[name]
  return (
    <div className="space-y-1">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        type={secret ? 'password' : 'text'}
        autoComplete="off"
        defaultValue={secret ? '' : values[name]}
        placeholder={
          secret
            ? source === 'database'
              ? 'Saved (leave blank to keep)'
              : source === 'environment'
                ? 'Using environment variable (enter to override)'
                : 'Not set'
            : placeholder
        }
      />
      {secret && source === 'database' && (
        <label className="flex items-center gap-2 text-xs text-gray-500">
          <input type="checkbox" name={`${name}.clear`} /> Clear saved value
        </label>
      )}
      {!secret && source === 'environment' && (
        <p className="text-xs text-gray-500">Currently from an environment variable; saving a value here overrides it.</p>
      )}
      {help && <p className="text-xs text-gray-500">{help}</p>}
    </div>
  )
}

function Toggle({ name, label, values }: { name: string; label: string; values: Record<string, string> }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={values[name] === 'true'} />
      {label}
    </label>
  )
}

export function SettingsForm({ values, sources, encryptionConfigured, kioskConfigured }: Props) {
  const [pending, startTransition] = useTransition()
  const [testing, setTesting] = useState<string | null>(null)
  const [kioskUrl, setKioskUrl] = useState<string | null>(null)

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    startTransition(async () => {
      const result = await saveSettings(formData)
      if (result.error) toast.error(result.error)
      else toast.success('Settings saved')
    })
  }

  const runTest = async (name: string, fn: () => Promise<{ ok: boolean; message: string }>) => {
    setTesting(name)
    const result = await fn()
    if (result.ok) toast.success(result.message)
    else toast.error(result.message)
    setTesting(null)
  }

  const generateToken = async () => {
    const result = await generateKioskTokenAction()
    if (result.error || !result.token) {
      toast.error(result.error || 'Failed to generate token')
      return
    }
    setKioskUrl(`${window.location.origin}/kiosk/activate?token=${result.token}`)
    toast.success('New kiosk link generated')
  }

  const webhookUrl = typeof window !== 'undefined' ? `${window.location.origin}/api/webhooks/docuseal` : '/api/webhooks/docuseal'

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {!encryptionConfigured && (
        <div className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <strong>SETTINGS_ENCRYPTION_KEY is not set.</strong> Secret values (API key, webhook secret, client secret)
          cannot be saved from this page until it is set in the server environment (16+ random characters). You can
          also provide them as environment variables (DOCUSEAL_API_KEY, DOCUSEAL_WEBHOOK_SECRET, M365_CLIENT_SECRET).
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>This application</CardTitle>
          <CardDescription>Used to build the return link that brings the kiosk back after signing.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field name="app.publicUrl" label="Public URL of this app" placeholder="https://inventory.school.local" values={values} sources={sources}
            help="The address the kiosk uses to reach this app. Leave blank to detect it automatically." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>DocuSeal</CardTitle>
          <CardDescription>Your self-hosted DocuSeal server and the template that holds both documents.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field name="docuseal.baseUrl" label="DocuSeal URL (server to server)" placeholder="http://docuseal:3000" values={values} sources={sources}
            help="How this app reaches DocuSeal. Inside Docker this is usually http://docuseal:3000." />
          <Field name="docuseal.publicUrl" label="DocuSeal URL (kiosk browser)" placeholder="https://sign.school.local" values={values} sources={sources}
            help="How the kiosk reaches DocuSeal. Leave blank to use the URL above." />
          <Field name="docuseal.apiKey" label="API key" secret values={values} sources={sources}
            help="From DocuSeal: Settings > API." />
          <Field name="docuseal.templateId" label="Template ID" placeholder="1" values={values} sources={sources}
            help="The template containing both the laptop agreement and acceptable use policy (the number in its URL)." />
          <Field name="docuseal.signerRole" label="Signer role name" placeholder="First Party" values={values} sources={sources}
            help="Must match the signing role name in the DocuSeal template." />
          <Field name="docuseal.webhookSecret" label="Webhook secret" secret values={values} sources={sources}
            help="Any long random string. Add the same value to DocuSeal as a custom header named X-Webhook-Secret." />
          <p className="text-xs text-gray-500">
            Webhook URL to enter in DocuSeal (event <code>submission.completed</code>): <code>{webhookUrl}</code>
          </p>
          <Button type="button" variant="outline" disabled={testing === 'docuseal'} onClick={() => runTest('docuseal', testDocuSealAction)}>
            {testing === 'docuseal' ? 'Testing...' : 'Test DocuSeal connection (saved settings)'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Microsoft 365</CardTitle>
          <CardDescription>
            An Entra ID app registration with a client secret. Used for SharePoint upload and sending email.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field name="m365.tenantId" label="Tenant ID" values={values} sources={sources} />
          <Field name="m365.clientId" label="Application (client) ID" values={values} sources={sources} />
          <Field name="m365.clientSecret" label="Client secret" secret values={values} sources={sources} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>SharePoint</CardTitle>
          <CardDescription>Save a copy of every signed document to a document library.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Toggle name="sharepoint.enabled" label="Upload signed documents to SharePoint" values={values} />
          <Field name="sharepoint.siteUrl" label="Site URL" placeholder="https://contoso.sharepoint.com/sites/IT" values={values} sources={sources} />
          <Field name="sharepoint.library" label="Document library" placeholder="Documents" values={values} sources={sources} />
          <Field name="sharepoint.folder" label="Folder" placeholder="Laptop Agreements/{year}" values={values} sources={sources}
            help="Created automatically. {year} is replaced with the year of signing." />
          <Button type="button" variant="outline" disabled={testing === 'sharepoint'} onClick={() => runTest('sharepoint', testSharePointAction)}>
            {testing === 'sharepoint' ? 'Testing...' : 'Test SharePoint (saved settings)'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Email</CardTitle>
          <CardDescription>Email signed copies to the member of staff using Microsoft Graph.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Toggle name="mail.enabled" label="Email signed copies to staff" values={values} />
          <Field name="mail.sender" label="Send from (mailbox address)" placeholder="itsupport@school.org" values={values} sources={sources}
            help="A shared mailbox is recommended. The app registration needs permission to send as this mailbox." />
          <Field name="mail.bcc" label="BCC (optional)" placeholder="hr@school.org" values={values} sources={sources}
            help="Comma-separated addresses that also receive a copy." />
          <Button type="button" variant="outline" disabled={testing === 'mail'} onClick={() => runTest('mail', testMailAction)}>
            {testing === 'mail' ? 'Testing...' : 'Check mailbox (saved settings)'}
          </Button>
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving...' : 'Save settings'}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Signing kiosk</CardTitle>
          <CardDescription>
            Generates a private link that authorises one device (the Surface) to show agreements.
            {kioskConfigured ? ' A kiosk link already exists; generating a new one disables the old one.' : ''}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button type="button" variant="outline" onClick={generateToken}>
            {kioskConfigured ? 'Generate new kiosk link' : 'Generate kiosk link'}
          </Button>
          {kioskUrl && (
            <div className="space-y-1">
              <p className="text-xs text-amber-700">Copy this now - it is not shown again. Open it once on the kiosk device.</p>
              <Input readOnly value={kioskUrl} onFocus={(e) => e.currentTarget.select()} />
            </div>
          )}
        </CardContent>
      </Card>
    </form>
  )
}

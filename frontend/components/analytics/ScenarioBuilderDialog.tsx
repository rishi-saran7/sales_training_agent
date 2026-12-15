"use client"

import { Check, Loader2, Mic, Sparkles } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { ScenarioForm, TraineeItem } from "@/lib/types"
import { describeVoice } from "@/lib/voice"
import { cn } from "@/lib/utils"

const SEX_OPTIONS = ["Male", "Female", "Non-binary", "Unspecified"] as const

export interface ScenarioBuilderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  isEditing: boolean
  form: ScenarioForm
  onFieldChange: (key: keyof ScenarioForm, value: string) => void
  traineeList: TraineeItem[]
  polishedPrompt: string
  /** True when the form changed after the preview was generated (UI hint only). */
  previewOutOfDate: boolean
  polishLoading: boolean
  polishError: string
  saveLoading: boolean
  saveError: string
  onPolish: () => void
  onSave: () => void
}

type StepState = "done" | "current" | "todo"

function Stepper({ steps }: { steps: { label: string; state: StepState }[] }) {
  return (
    <ol aria-label="Progress" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      {steps.map((step, index) => (
        <li
          key={step.label}
          aria-current={step.state === "current" ? "step" : undefined}
          className="flex items-center gap-2"
        >
          <span
            className={cn(
              "flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold",
              step.state === "done" && "border-success bg-success text-primary-foreground",
              step.state === "current" && "border-primary bg-nav-active text-primary",
              step.state === "todo" && "border-border-strong text-text-muted"
            )}
          >
            {step.state === "done" ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
          </span>
          <span
            className={cn(
              "font-medium",
              step.state === "todo" ? "text-text-muted" : "text-foreground"
            )}
          >
            {step.label}
            {step.state === "done" ? <span className="sr-only"> (done)</span> : null}
          </span>
          {index < steps.length - 1 ? (
            <span aria-hidden="true" className="mx-1 hidden h-px w-6 bg-border-strong sm:block" />
          ) : null}
        </li>
      ))}
    </ol>
  )
}

function Field({
  id,
  label,
  required,
  children,
  className,
}: {
  id: string
  label: string
  required?: boolean
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>
        {label}
        {required ? (
          <span aria-hidden="true" className="ml-0.5 text-danger-fg">
            *
          </span>
        ) : null}
      </Label>
      {children}
    </div>
  )
}

export function ScenarioBuilderDialog({
  open,
  onOpenChange,
  isEditing,
  form,
  onFieldChange,
  traineeList,
  polishedPrompt,
  previewOutOfDate,
  polishLoading,
  polishError,
  saveLoading,
  saveError,
  onPolish,
  onSave,
}: ScenarioBuilderDialogProps) {
  const describeDone = Boolean(form.title && form.persona_situation)
  const polished = Boolean(polishedPrompt)
  const steps: { label: string; state: StepState }[] = [
    { label: "Describe", state: describeDone ? "done" : "current" },
    { label: "Polish", state: polished ? "done" : describeDone ? "current" : "todo" },
    { label: "Save", state: polished ? "current" : "todo" },
  ]

  const voice = describeVoice(form.persona_sex, form.persona_age)
  const sexIsListed = SEX_OPTIONS.some((option) => option === form.persona_sex)
  const saveDisabled = saveLoading || !polished

  const text = (key: keyof ScenarioForm) => ({
    value: form[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      onFieldChange(key, event.target.value),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex h-dvh max-h-dvh w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 p-0 md:h-auto md:max-h-[calc(100dvh-2rem)] md:w-[calc(100%-2rem)] md:max-w-[1140px] md:rounded-2xl md:border md:p-0"
      >
        <div className="shrink-0 space-y-3 border-b border-border px-5 py-4 pr-16 md:px-6">
          <div className="space-y-1">
            <DialogTitle>{isEditing ? "Edit scenario" : "New custom scenario"}</DialogTitle>
            <DialogDescription>
              Describe the customer, let the AI polish it, then save it for your trainees.
            </DialogDescription>
          </div>
          <Stepper steps={steps} />
        </div>

        <div className="grid min-h-0 flex-1 gap-6 overflow-y-auto px-5 py-5 md:px-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
            <Field id="sb-title" label="Scenario title" required>
              <Input
                id="sb-title"
                type="text"
                aria-required="true"
                placeholder="e.g. Skeptical CFO evaluating SaaS cost"
                {...text("title")}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_110px_minmax(0,1fr)]">
              <Field id="sb-name" label="Persona name">
                <Input id="sb-name" type="text" placeholder="e.g. Sarah (optional)" {...text("persona_name")} />
              </Field>
              <Field id="sb-age" label="Age">
                <Input id="sb-age" type="text" inputMode="numeric" placeholder="e.g. 45" {...text("persona_age")} />
              </Field>
              <Field id="sb-sex" label="Sex">
                <NativeSelect id="sb-sex" {...text("persona_sex")}>
                  <option value="">Select…</option>
                  {!sexIsListed && form.persona_sex ? (
                    <option value={form.persona_sex}>{form.persona_sex}</option>
                  ) : null}
                  {SEX_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>

            <Field id="sb-tone" label="Tone">
              <Input
                id="sb-tone"
                type="text"
                placeholder="e.g. aggressive and impatient, friendly but skeptical"
                {...text("persona_tone")}
              />
            </Field>

            <Field id="sb-behaviour" label="Behaviour">
              <Textarea
                id="sb-behaviour"
                rows={2}
                placeholder="How do they behave during the call? (e.g. interrupts often, asks many questions)"
                {...text("persona_behaviour")}
              />
            </Field>

            <Field id="sb-situation" label="Situation / scenario" required>
              <Textarea
                id="sb-situation"
                rows={3}
                aria-required="true"
                placeholder="What is this customer's current situation or pain point? (e.g. Their software contract is expiring and they are evaluating vendors)"
                {...text("persona_situation")}
              />
            </Field>

            <Field id="sb-objections" label="Objections">
              <Textarea
                id="sb-objections"
                rows={2}
                placeholder="What objections will they raise? (e.g. Price is too high, needs board approval)"
                {...text("persona_objections")}
              />
            </Field>

            <Field id="sb-goal" label="What makes them say yes">
              <Textarea
                id="sb-goal"
                rows={2}
                placeholder="What would make this customer agree to move forward? (e.g. A free trial, ROI proof)"
                {...text("persona_goal")}
              />
            </Field>

            <Field id="sb-assign" label="Assign to">
              <NativeSelect id="sb-assign" {...text("assigned_to")}>
                <option value="">All trainees in organization</option>
                {traineeList.map((trainee) => (
                  <option key={trainee.user_id} value={trainee.user_id}>
                    {trainee.email}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>

          <aside aria-label="Polished prompt and voice" className="space-y-4 lg:sticky lg:top-0 lg:self-start">
            <section
              aria-labelledby="sb-preview-heading"
              className="space-y-3 rounded-xl border border-border bg-surface-2 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id="sb-preview-heading" className="font-grotesk text-lg font-semibold text-foreground">
                  Polished prompt
                </h3>
                {polished ? (
                  previewOutOfDate ? (
                    <Badge variant="warning">Out of date — re-polish</Badge>
                  ) : (
                    <Badge variant="success">Up to date</Badge>
                  )
                ) : (
                  <Badge variant="secondary">Not generated</Badge>
                )}
              </div>
              <div aria-live="polite">
                {polished ? (
                  <p className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words text-base leading-relaxed text-foreground">
                    {polishedPrompt}
                  </p>
                ) : (
                  <p className="text-base text-text-secondary">
                    Nothing here yet. Fill in the title and situation, then click{" "}
                    <span className="font-semibold text-foreground">Polish &amp; fix grammar</span> to
                    generate the prompt the AI customer will follow.
                  </p>
                )}
              </div>
              <p className="border-t border-border pt-3 text-sm text-text-muted">
                The AI always plays the customer. Trainees practise as the salesperson.
              </p>
            </section>

            <section
              aria-labelledby="sb-voice-heading"
              className="flex gap-3 rounded-xl border border-border bg-surface-2 p-4"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-nav-active text-customer-fg">
                <Mic className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-1">
                <h3 id="sb-voice-heading" className="text-base font-semibold text-foreground">
                  Voice
                </h3>
                <p className="text-base text-foreground">
                  {voice.label} <span className="text-text-muted">· {voice.voice}</span>
                </p>
                <p className="text-sm text-text-muted">
                  Picked automatically from sex and age. Not editable here.
                </p>
              </div>
            </section>
          </aside>
        </div>

        <div className="shrink-0 space-y-2 border-t border-border bg-card px-5 py-3 md:px-6">
          {polishError || saveError ? (
            <div role="alert" className="space-y-1 text-base text-danger-fg">
              {polishError ? <p>{polishError}</p> : null}
              {saveError ? <p>{saveError}</p> : null}
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
            <Button
              type="button"
              variant="accent"
              onClick={onPolish}
              disabled={polishLoading}
              className="col-span-2 sm:col-span-1"
            >
              {polishLoading ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles aria-hidden="true" />
              )}
              {polishLoading ? "Polishing..." : "Polish & fix grammar"}
            </Button>
            {!polished ? (
              <p id="sb-save-hint" className="col-span-2 text-sm text-text-muted sm:ml-auto">
                Polish the scenario to enable Save.
              </p>
            ) : null}
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className={polished ? "sm:ml-auto" : undefined}
            >
              Cancel
            </Button>
            <Tooltip>
              <TooltipTrigger asChild>
                <span tabIndex={saveDisabled ? 0 : -1} className="inline-flex rounded-lg">
                  <Button
                    type="button"
                    onClick={onSave}
                    disabled={saveDisabled}
                    aria-describedby={!polished ? "sb-save-hint" : undefined}
                    className="w-full"
                  >
                    {saveLoading ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                    {saveLoading ? "Saving..." : "Save scenario"}
                  </Button>
                </span>
              </TooltipTrigger>
              {!polished ? (
                <TooltipContent>
                  Click &quot;Polish &amp; fix grammar&quot; first. The saved scenario uses the polished
                  prompt.
                </TooltipContent>
              ) : null}
            </Tooltip>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

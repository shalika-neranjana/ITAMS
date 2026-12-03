"use client"

import { DownloadIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

/** A photo's thumbnail that opens it full size in a lightbox. */
export function ImagePreview({
  src,
  download,
  name,
  description,
}: {
  /** The address of the image itself. */
  src: string
  /** The address that downloads the file. */
  download: string
  name: string
  description?: string
}) {
  return (
    <Dialog>
      <DialogTrigger
        className="group block size-10 shrink-0 overflow-hidden border bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        aria-label={`Preview ${name}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a private file from our own route */}
        <img
          src={src}
          alt=""
          loading="lazy"
          className="size-full object-cover transition-transform group-hover:scale-110"
        />
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100svh-2rem)] sm:max-w-3xl">
        <DialogHeader className="pr-8">
          <DialogTitle className="truncate">{name}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div className="flex min-h-0 items-center justify-center bg-muted/50">
          {/* eslint-disable-next-line @next/next/no-img-element -- a private file from our own route */}
          <img
            src={src}
            alt={name}
            className="max-h-[70svh] w-auto object-contain"
          />
        </div>
        <div className="flex justify-end">
          <a
            href={download}
            download
            className={buttonVariants({ variant: "outline" })}
          >
            <DownloadIcon aria-hidden />
            Download
          </a>
        </div>
      </DialogContent>
    </Dialog>
  )
}

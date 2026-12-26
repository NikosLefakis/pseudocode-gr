import type { ReactNode } from 'react'

/** Το παράθυρο της εφαρμογής, με καρτέλα αρχείου όπως στο IDE. */
export const Frame = ({ file, action, className = '', children }: {
  file: string; action?: ReactNode; className?: string; children: ReactNode
}) => (
  <div className={`frame overflow-hidden rounded-xl border border-rule bg-term ${className}`}>
    <div className="flex min-h-[48px] items-stretch justify-between bg-bar">
      <span className="flex items-center border-b-2 border-kw bg-edit px-3 text-[14px] sm:text-[15px] font-semibold sm:px-6">{file}</span>
      {action}
    </div>
    {children}
  </div>
)

'use client'

import React from 'react'
import { callAIAgent, uploadFiles, AIAgentResponse } from '@/lib/aiAgent'
import { useState, useCallback, useRef, useEffect } from 'react'
import { FiUpload, FiFile, FiX, FiCheck, FiAlertTriangle, FiAlertCircle, FiInfo, FiDownload, FiClock, FiChevronRight, FiEdit3, FiShield, FiFileText, FiActivity, FiHome, FiMenu, FiSearch, FiFilter, FiChevronDown, FiChevronUp, FiTrash2, FiRefreshCw, FiLayers } from 'react-icons/fi'

// ── Agent IDs ──
const ORCHESTRATOR_ID = '69a152c371dab2e430558eeb'
const FINALIZER_ID = '69a152d917c393ca33ea11f5'

// ── Agents info for status display ──
const AGENTS = [
  { id: ORCHESTRATOR_ID, name: 'Compliance Orchestrator', purpose: 'Coordinates extraction, validation, and drafting' },
  { id: FINALIZER_ID, name: 'Document Finalizer', purpose: 'Generates filing-ready documents with audit trail' },
]

// ── TypeScript Interfaces ──
interface ExtractedField {
  category: string
  field_name: string
  field_value: string
  confidence: string
  source_document: string
}

interface ValidationFlag {
  severity: string
  field_reference: string
  description: string
  suggested_resolution: string
  rule_reference: string
}

interface DraftSection {
  section_number: string
  section_title: string
  content: string
}

interface Calculation {
  label: string
  value: string
  formula?: string
}

interface DraftDocument {
  document_title: string
  form_type: string
  assessment_period: string
  sections: DraftSection[]
  calculations: Calculation[]
  notes: string
}

interface ExtractionSummary {
  total_fields_extracted: number
  document_types: string[]
  extracted_fields: ExtractedField[]
  missing_fields: string[]
}

interface ValidationReport {
  overall_status: string
  total_errors: number
  total_warnings: number
  total_info: number
  flags: ValidationFlag[]
}

interface OrchestratorResponse {
  compliance_type: string
  processing_status: string
  extraction_summary: ExtractionSummary
  validation_report: ValidationReport
  draft_document: DraftDocument
  metadata: {
    processed_at: string
    total_documents: number
    processing_notes: string
  }
}

interface FinalizedDoc {
  document_title: string
  form_type: string
  compliance_type: string
  assessment_period: string
  entity_name: string
  entity_id: string
  generation_date: string
  final_document_content: DraftSection[]
  calculations_summary: { label: string; value: string }[]
  audit_trail: {
    extraction_timestamp: string
    validation_timestamp: string
    approval_timestamp: string
    user_edits: { field: string; original_value: string; edited_value: string; edit_timestamp: string }[]
    validation_flags_resolved: { flag: string; resolution: string; resolved_at: string }[]
  }
  compliance_checklist: { check_item: string; status: string }[]
  status: string
  file_url?: string
  file_name?: string
}

interface UserEdit {
  field: string
  original_value: string
  edited_value: string
  edit_timestamp: string
}

interface ActivityEntry {
  timestamp: string
  action: string
  description: string
  filing_ref: string
  icon: 'extract' | 'validate' | 'edit' | 'approve' | 'finalize' | 'upload' | 'process'
}

interface UploadedFile {
  name: string
  size: number
  id?: string
}

// ── Sample Data ──
const SAMPLE_EXTRACTED_FIELDS: ExtractedField[] = [
  { category: 'Personal Info', field_name: 'PAN Number', field_value: 'ABCDE1234F', confidence: 'High', source_document: 'Form16.pdf' },
  { category: 'Personal Info', field_name: 'Full Name', field_value: 'Rajesh Kumar Sharma', confidence: 'High', source_document: 'Form16.pdf' },
  { category: 'Personal Info', field_name: 'Assessment Year', field_value: '2024-25', confidence: 'High', source_document: 'Form16.pdf' },
  { category: 'Income', field_name: 'Gross Total Income', field_value: '18,50,000', confidence: 'High', source_document: 'Form16.pdf' },
  { category: 'Income', field_name: 'Salary Income', field_value: '15,00,000', confidence: 'High', source_document: 'Form16.pdf' },
  { category: 'Income', field_name: 'Other Sources', field_value: '3,50,000', confidence: 'Medium', source_document: 'BankStatement.pdf' },
  { category: 'Deductions', field_name: 'Section 80C', field_value: '1,50,000', confidence: 'High', source_document: 'InvestmentProofs.pdf' },
  { category: 'Deductions', field_name: 'Section 80D', field_value: '25,000', confidence: 'Medium', source_document: 'InsuranceReceipt.pdf' },
  { category: 'Deductions', field_name: 'HRA Exemption', field_value: '2,40,000', confidence: 'High', source_document: 'RentReceipts.pdf' },
  { category: 'Tax', field_name: 'TDS Deducted', field_value: '1,85,000', confidence: 'High', source_document: 'Form16.pdf' },
  { category: 'Tax', field_name: 'Advance Tax Paid', field_value: '50,000', confidence: 'High', source_document: 'Challan.pdf' },
]

const SAMPLE_FLAGS: ValidationFlag[] = [
  { severity: 'error', field_reference: 'Section 80C', description: 'Investment proof total exceeds Rs 1,50,000 limit under Section 80C', suggested_resolution: 'Cap the deduction at Rs 1,50,000 or verify if additional amount qualifies under 80CCD(1B)', rule_reference: 'IT Act Section 80C' },
  { severity: 'warning', field_reference: 'HRA Exemption', description: 'HRA exemption claimed without rent agreement on file', suggested_resolution: 'Attach rent agreement or landlord PAN if annual rent exceeds Rs 1,00,000', rule_reference: 'IT Rule 2A' },
  { severity: 'warning', field_reference: 'Other Sources Income', description: 'Interest income from savings account not separately disclosed', suggested_resolution: 'Break down Other Sources into FD interest, savings interest, and other income', rule_reference: 'IT Act Section 56' },
  { severity: 'info', field_reference: 'Advance Tax', description: 'Advance tax instalments appear to follow standard quarterly schedule', suggested_resolution: 'No action needed - pattern is compliant', rule_reference: 'IT Act Section 208' },
]

const SAMPLE_DRAFT: DraftDocument = {
  document_title: 'Income Tax Return - ITR-1 (Sahaj)',
  form_type: 'ITR-1',
  assessment_period: 'AY 2024-25',
  sections: [
    { section_number: '1', section_title: 'Personal Information', content: 'Name: Rajesh Kumar Sharma\nPAN: ABCDE1234F\nAssessment Year: 2024-25\nFiling Status: Individual\nResidential Status: Resident' },
    { section_number: '2', section_title: 'Income from Salary', content: 'Gross Salary: Rs 15,00,000\nExemptions under Section 10: Rs 2,40,000 (HRA)\nNet Salary: Rs 12,60,000' },
    { section_number: '3', section_title: 'Income from Other Sources', content: 'Interest on Savings: Rs 45,000\nFixed Deposit Interest: Rs 2,80,000\nOther Income: Rs 25,000\nTotal: Rs 3,50,000' },
    { section_number: '4', section_title: 'Deductions under Chapter VI-A', content: 'Section 80C (PPF, ELSS, LIC): Rs 1,50,000\nSection 80D (Health Insurance): Rs 25,000\nTotal Deductions: Rs 1,75,000' },
    { section_number: '5', section_title: 'Tax Computation', content: 'Gross Total Income: Rs 18,50,000\nLess: Deductions: Rs 1,75,000\nTaxable Income: Rs 16,75,000\nTax on Total Income: Rs 2,62,500\nLess: Rebate u/s 87A: Nil\nAdd: Surcharge: Nil\nAdd: Cess (4%): Rs 10,500\nTotal Tax Liability: Rs 2,73,000' },
  ],
  calculations: [
    { label: 'Gross Total Income', value: 'Rs 18,50,000', formula: 'Salary + Other Sources' },
    { label: 'Total Deductions', value: 'Rs 1,75,000', formula: '80C + 80D' },
    { label: 'Taxable Income', value: 'Rs 16,75,000', formula: 'GTI - Deductions' },
    { label: 'Tax Liability', value: 'Rs 2,73,000', formula: 'Slab rates + Cess' },
    { label: 'TDS + Advance Tax', value: 'Rs 2,35,000', formula: 'TDS + Advance' },
    { label: 'Tax Payable / Refund', value: 'Rs 38,000 Payable', formula: 'Liability - Paid' },
  ],
  notes: 'Please verify HRA exemption calculation with rent agreement. Interest income breakdown may need revision per bank certificates.',
}

const SAMPLE_ACTIVITY: ActivityEntry[] = [
  { timestamp: '2024-03-15 10:30:22', action: 'File Upload', description: 'Uploaded 4 documents: Form16.pdf, BankStatement.pdf, InvestmentProofs.pdf, InsuranceReceipt.pdf', filing_ref: 'ITR-2024-001', icon: 'upload' },
  { timestamp: '2024-03-15 10:30:45', action: 'Processing Started', description: 'Compliance Orchestrator initiated ITR processing pipeline', filing_ref: 'ITR-2024-001', icon: 'process' },
  { timestamp: '2024-03-15 10:31:12', action: 'Data Extraction', description: 'Document Extractor completed - 11 fields extracted from 4 documents', filing_ref: 'ITR-2024-001', icon: 'extract' },
  { timestamp: '2024-03-15 10:31:38', action: 'Validation Complete', description: 'Regulatory Validator found 1 error, 2 warnings, 1 info flag', filing_ref: 'ITR-2024-001', icon: 'validate' },
  { timestamp: '2024-03-15 10:32:05', action: 'Draft Generated', description: 'Compliance Drafter produced ITR-1 draft with 5 sections', filing_ref: 'ITR-2024-001', icon: 'approve' },
]

const SAMPLE_FINALIZED: FinalizedDoc[] = [
  {
    document_title: 'Income Tax Return - ITR-1 (Sahaj)',
    form_type: 'ITR-1',
    compliance_type: 'ITR',
    assessment_period: 'AY 2024-25',
    entity_name: 'Rajesh Kumar Sharma',
    entity_id: 'ABCDE1234F',
    generation_date: '2024-03-15',
    final_document_content: [],
    calculations_summary: [{ label: 'Tax Payable', value: 'Rs 38,000' }],
    audit_trail: { extraction_timestamp: '2024-03-15T10:31:12Z', validation_timestamp: '2024-03-15T10:31:38Z', approval_timestamp: '2024-03-15T10:35:00Z', user_edits: [], validation_flags_resolved: [] },
    compliance_checklist: [{ check_item: 'All mandatory fields filled', status: 'passed' }, { check_item: 'Tax computations verified', status: 'passed' }],
    status: 'Finalized',
    file_url: '#',
    file_name: 'ITR1_AY2024-25_ABCDE1234F.pdf',
  },
]

// ── Markdown Renderer ──
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      <span key={i}>{part}</span>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ── Utility ──
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

function getNowISO(): string {
  return new Date().toISOString()
}

function getNowReadable(): string {
  return new Date().toLocaleString('en-IN', { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

// ── ErrorBoundary ──
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[hsl(20,30%,4%)] text-[hsl(35,20%,90%)]">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-[hsl(35,15%,55%)] mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-[hsl(36,60%,31%)] text-[hsl(35,20%,90%)] rounded-lg text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ── Sidebar Component ──
function Sidebar({ activeScreen, setActiveScreen, collapsed, setCollapsed, pendingCount, completedCount, flaggedCount }: {
  activeScreen: string
  setActiveScreen: (s: 'dashboard' | 'review' | 'finalized' | 'activity') => void
  collapsed: boolean
  setCollapsed: (v: boolean) => void
  pendingCount: number
  completedCount: number
  flaggedCount: number
}) {
  const items = [
    { key: 'dashboard' as const, label: 'Dashboard', icon: <FiHome className="w-5 h-5" /> },
    { key: 'review' as const, label: 'Review', icon: <FiEdit3 className="w-5 h-5" /> },
    { key: 'finalized' as const, label: 'Documents', icon: <FiFileText className="w-5 h-5" /> },
    { key: 'activity' as const, label: 'Activity', icon: <FiActivity className="w-5 h-5" /> },
  ]

  return (
    <div className={`${collapsed ? 'w-16' : 'w-56'} flex-shrink-0 bg-[hsl(20,28%,6%)] border-r border-[hsl(20,18%,12%)] flex flex-col transition-all duration-300 min-h-screen`}>
      <div className="p-4 flex items-center justify-between border-b border-[hsl(20,18%,12%)]">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <FiShield className="w-6 h-6 text-[hsl(36,60%,31%)]" />
            <span className="font-serif text-lg tracking-wide text-[hsl(35,20%,90%)]">ComplianceDesk</span>
          </div>
        )}
        <button onClick={() => setCollapsed(!collapsed)} className="p-1 rounded-lg hover:bg-[hsl(20,18%,12%)] text-[hsl(35,15%,55%)] transition-colors">
          <FiMenu className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 py-4 space-y-1 px-2">
        {items.map((item) => (
          <button
            key={item.key}
            onClick={() => setActiveScreen(item.key)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-sans transition-all duration-200 ${activeScreen === item.key ? 'bg-[hsl(20,18%,12%)] text-[hsl(36,60%,31%)]' : 'text-[hsl(35,15%,55%)] hover:bg-[hsl(20,18%,12%)] hover:text-[hsl(35,20%,90%)]'}`}
          >
            {item.icon}
            {!collapsed && <span className="tracking-wide">{item.label}</span>}
          </button>
        ))}
      </nav>

      {!collapsed && (
        <div className="p-4 border-t border-[hsl(20,18%,12%)] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[hsl(35,15%,55%)]">Pending</span>
            <span className="text-[hsl(36,60%,31%)] font-semibold">{pendingCount}</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[hsl(35,15%,55%)]">Completed</span>
            <span className="text-[hsl(35,20%,90%)] font-semibold">{completedCount}</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[hsl(35,15%,55%)]">Flagged</span>
            <span className="text-[hsl(0,63%,31%)] font-semibold">{flaggedCount}</span>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Dashboard Screen ──
function DashboardScreen({
  complianceType, setComplianceType,
  uploadedFiles, setUploadedFiles,
  assetIds, setAssetIds,
  isProcessing, processingStep,
  onProcess,
  finalizedDocs,
  sampleData,
  errorMessage,
  flaggedCount,
}: {
  complianceType: 'ITR' | 'GST' | 'ROC' | null
  setComplianceType: (t: 'ITR' | 'GST' | 'ROC') => void
  uploadedFiles: UploadedFile[]
  setUploadedFiles: React.Dispatch<React.SetStateAction<UploadedFile[]>>
  assetIds: string[]
  setAssetIds: React.Dispatch<React.SetStateAction<string[]>>
  isProcessing: boolean
  processingStep: string
  onProcess: () => void
  finalizedDocs: FinalizedDoc[]
  sampleData: boolean
  errorMessage: string
  flaggedCount: number
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  const handleFiles = useCallback(async (files: FileList | File[]) => {
    const fileArr = Array.from(files)
    if (fileArr.length === 0) return

    setIsUploading(true)
    setUploadError('')

    try {
      const result = await uploadFiles(fileArr)
      if (result.success) {
        const newFiles = fileArr.map((f, i) => ({
          name: f.name,
          size: f.size,
          id: Array.isArray(result.asset_ids) ? result.asset_ids[i] : undefined,
        }))
        setUploadedFiles(prev => [...prev, ...newFiles])
        setAssetIds(prev => [...prev, ...(Array.isArray(result.asset_ids) ? result.asset_ids : [])])
      } else {
        setUploadError(result.error ?? result.message ?? 'Upload failed')
      }
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : 'Upload failed')
    } finally {
      setIsUploading(false)
    }
  }, [setUploadedFiles, setAssetIds])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    if (e.dataTransfer.files) {
      handleFiles(e.dataTransfer.files)
    }
  }, [handleFiles])

  const removeFile = (idx: number) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== idx))
    setAssetIds(prev => prev.filter((_, i) => i !== idx))
  }

  const compTypes = ['ITR', 'GST', 'ROC'] as const

  const displayFiles = sampleData && uploadedFiles.length === 0
    ? [{ name: 'Form16_2024.pdf', size: 245760 }, { name: 'BankStatement_Q4.pdf', size: 512000 }, { name: 'InvestmentProofs.pdf', size: 189440 }]
    : uploadedFiles

  const displayDocs = sampleData ? SAMPLE_FINALIZED : finalizedDocs
  const displayType = sampleData && !complianceType ? 'ITR' : complianceType

  const pendingCount = sampleData ? 1 : (isProcessing ? 1 : 0)
  const completedCount = displayDocs.length

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mb-6">
        <h1 className="font-serif text-2xl tracking-wide text-[hsl(35,20%,90%)]">Dashboard</h1>
        <p className="text-sm text-[hsl(35,15%,55%)] mt-1 font-sans leading-relaxed">Upload documents and initiate compliance processing</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left column: Compliance Type + Upload */}
        <div className="lg:col-span-3 space-y-6">
          {/* Compliance Type */}
          <div className="bg-[hsl(20,25%,7%)] border border-[hsl(20,18%,16%)] rounded-lg p-5 shadow-md">
            <h2 className="font-serif text-lg tracking-wide mb-4 text-[hsl(35,20%,90%)]">Compliance Type</h2>
            <div className="flex gap-3">
              {compTypes.map((t) => (
                <button
                  key={t}
                  onClick={() => setComplianceType(t)}
                  className={`flex-1 py-3 px-4 rounded-lg text-sm font-sans font-medium tracking-wide transition-all duration-200 border ${(displayType === t) ? 'bg-[hsl(36,60%,31%)] border-[hsl(36,60%,31%)] text-[hsl(35,20%,90%)] shadow-lg shadow-[hsl(36,60%,31%)]/20' : 'bg-[hsl(20,20%,12%)] border-[hsl(20,18%,16%)] text-[hsl(35,15%,55%)] hover:border-[hsl(36,60%,31%)]/50 hover:text-[hsl(35,20%,90%)]'}`}
                >
                  {t === 'ITR' ? 'Income Tax Return' : t === 'GST' ? 'GST Filing' : 'ROC Filing'}
                </button>
              ))}
            </div>
          </div>

          {/* File Upload */}
          <div className="bg-[hsl(20,25%,7%)] border border-[hsl(20,18%,16%)] rounded-lg p-5 shadow-md">
            <h2 className="font-serif text-lg tracking-wide mb-4 text-[hsl(35,20%,90%)]">Document Upload</h2>
            <div
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-[hsl(20,18%,16%)] rounded-lg p-8 text-center cursor-pointer hover:border-[hsl(36,60%,31%)]/50 transition-colors"
            >
              <FiUpload className="w-8 h-8 mx-auto mb-3 text-[hsl(35,15%,55%)]" />
              <p className="text-sm text-[hsl(35,15%,55%)] font-sans">Drop files here or click to browse</p>
              <p className="text-xs text-[hsl(35,15%,55%)]/60 mt-1 font-sans">PDF, XLSX, CSV, JPG, PNG</p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.xlsx,.csv,.jpg,.jpeg,.png"
              className="hidden"
              onChange={(e) => { if (e.target.files) handleFiles(e.target.files) }}
            />

            {isUploading && (
              <div className="mt-4 flex items-center gap-2 text-sm text-[hsl(36,60%,31%)]">
                <FiRefreshCw className="w-4 h-4 animate-spin" />
                <span>Uploading files...</span>
              </div>
            )}

            {uploadError && (
              <p className="mt-3 text-sm text-[hsl(0,63%,31%)]">{uploadError}</p>
            )}

            {displayFiles.length > 0 && (
              <div className="mt-4 space-y-2">
                {displayFiles.map((f, i) => (
                  <div key={i} className="flex items-center justify-between py-2 px-3 bg-[hsl(20,20%,12%)] rounded-lg">
                    <div className="flex items-center gap-2">
                      <FiFile className="w-4 h-4 text-[hsl(36,60%,31%)]" />
                      <span className="text-sm text-[hsl(35,20%,90%)] font-sans">{f.name}</span>
                      <span className="text-xs text-[hsl(35,15%,55%)]">{formatFileSize(f.size)}</span>
                    </div>
                    {!sampleData && (
                      <button onClick={(e) => { e.stopPropagation(); removeFile(i) }} className="p-1 hover:bg-[hsl(20,18%,16%)] rounded text-[hsl(35,15%,55%)] hover:text-[hsl(0,63%,31%)] transition-colors">
                        <FiX className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Process CTA */}
          <button
            onClick={onProcess}
            disabled={isProcessing || (!sampleData && (!complianceType || uploadedFiles.length === 0))}
            className="w-full py-4 px-6 rounded-lg font-sans font-semibold text-sm tracking-wide transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed bg-[hsl(35,20%,90%)] text-[hsl(20,30%,8%)] hover:bg-[hsl(35,20%,85%)] shadow-lg hover:shadow-xl"
          >
            {isProcessing ? (
              <span className="flex items-center justify-center gap-3">
                <FiRefreshCw className="w-5 h-5 animate-spin" />
                {processingStep}
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <FiLayers className="w-5 h-5" />
                Process & Draft Compliance Document
              </span>
            )}
          </button>

          {errorMessage && (
            <div className="bg-[hsl(0,63%,31%)]/10 border border-[hsl(0,63%,31%)]/30 rounded-lg p-4">
              <p className="text-sm text-[hsl(0,63%,45%)]"><FiAlertCircle className="inline w-4 h-4 mr-1" /> {errorMessage}</p>
            </div>
          )}
        </div>

        {/* Right column: Stats + Recent */}
        <div className="lg:col-span-2 space-y-6">
          {/* Quick Stats */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Pending', value: pendingCount, color: 'hsl(36,60%,31%)' },
              { label: 'Completed', value: completedCount, color: 'hsl(27,61%,35%)' },
              { label: 'Flagged', value: flaggedCount, color: 'hsl(0,63%,31%)' },
            ].map((stat) => (
              <div key={stat.label} className="bg-[hsl(20,25%,7%)] border border-[hsl(20,18%,16%)] rounded-lg p-4 text-center shadow-md">
                <p className="text-2xl font-serif font-bold" style={{ color: stat.color }}>{stat.value}</p>
                <p className="text-xs text-[hsl(35,15%,55%)] mt-1 font-sans tracking-wide">{stat.label}</p>
              </div>
            ))}
          </div>

          {/* Recent Filings */}
          <div className="bg-[hsl(20,25%,7%)] border border-[hsl(20,18%,16%)] rounded-lg p-5 shadow-md">
            <h2 className="font-serif text-lg tracking-wide mb-4 text-[hsl(35,20%,90%)]">Recent Filings</h2>
            {displayDocs.length === 0 ? (
              <div className="text-center py-8">
                <FiFileText className="w-8 h-8 mx-auto mb-2 text-[hsl(35,15%,55%)]/40" />
                <p className="text-sm text-[hsl(35,15%,55%)]">No filings yet</p>
                <p className="text-xs text-[hsl(35,15%,55%)]/60 mt-1">Process documents to see results here</p>
              </div>
            ) : (
              <div className="space-y-3">
                {displayDocs.slice(0, 5).map((doc, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-[hsl(20,20%,12%)] rounded-lg hover:bg-[hsl(20,18%,15%)] transition-colors cursor-pointer">
                    <div>
                      <p className="text-sm text-[hsl(35,20%,90%)] font-sans">{doc.document_title ?? 'Untitled'}</p>
                      <p className="text-xs text-[hsl(35,15%,55%)] mt-0.5">{doc.compliance_type ?? ''} - {doc.assessment_period ?? ''}</p>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full font-sans ${doc.status === 'Finalized' ? 'bg-[hsl(120,30%,20%)] text-[hsl(120,40%,60%)]' : doc.status === 'Draft' ? 'bg-[hsl(36,60%,31%)]/20 text-[hsl(36,60%,50%)]' : 'bg-[hsl(20,20%,12%)] text-[hsl(35,15%,55%)]'}`}>
                      {doc.status ?? 'Unknown'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Agent Status */}
          <div className="bg-[hsl(20,25%,7%)] border border-[hsl(20,18%,16%)] rounded-lg p-5 shadow-md">
            <h2 className="font-serif text-sm tracking-wide mb-3 text-[hsl(35,15%,55%)]">AI Agents</h2>
            <div className="space-y-2">
              {AGENTS.map((agent) => (
                <div key={agent.id} className="flex items-start gap-2 text-xs">
                  <div className={`w-2 h-2 rounded-full mt-1 flex-shrink-0 ${isProcessing ? 'bg-[hsl(36,60%,31%)] animate-pulse' : 'bg-[hsl(120,40%,35%)]'}`} />
                  <div>
                    <p className="text-[hsl(35,20%,90%)] font-sans">{agent.name}</p>
                    <p className="text-[hsl(35,15%,55%)]/70">{agent.purpose}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Review Screen ──
function ReviewScreen({
  extractedFields, setExtractedFields,
  validationFlags,
  resolvedFlags, setResolvedFlags,
  draftDocument,
  metadata,
  userEdits, setUserEdits,
  isFinalizing,
  onFinalize,
  onBack,
  errorMessage,
  addActivity,
  complianceType,
}: {
  extractedFields: ExtractedField[]
  setExtractedFields: React.Dispatch<React.SetStateAction<ExtractedField[]>>
  validationFlags: ValidationFlag[]
  resolvedFlags: Set<number>
  setResolvedFlags: React.Dispatch<React.SetStateAction<Set<number>>>
  draftDocument: DraftDocument | null
  metadata: any
  userEdits: UserEdit[]
  setUserEdits: React.Dispatch<React.SetStateAction<UserEdit[]>>
  isFinalizing: boolean
  onFinalize: () => void
  onBack: () => void
  errorMessage: string
  addActivity: (a: ActivityEntry) => void
  complianceType: string | null
}) {
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set())

  const toggleCategory = (cat: string) => {
    setCollapsedCategories(prev => {
      const next = new Set(prev)
      if (next.has(cat)) next.delete(cat)
      else next.add(cat)
      return next
    })
  }

  const handleFieldEdit = (idx: number, newValue: string) => {
    const field = extractedFields[idx]
    if (!field) return
    const originalValue = field.field_value

    if (originalValue !== newValue) {
      setUserEdits(prev => [...prev, {
        field: field.field_name,
        original_value: originalValue,
        edited_value: newValue,
        edit_timestamp: getNowISO(),
      }])

      addActivity({
        timestamp: getNowReadable(),
        action: 'Field Edited',
        description: `Changed "${field.field_name}" from "${originalValue}" to "${newValue}"`,
        filing_ref: complianceType ?? 'N/A',
        icon: 'edit',
      })
    }

    setExtractedFields(prev => prev.map((f, i) => i === idx ? { ...f, field_value: newValue } : f))
  }

  const resolveFlag = (idx: number) => {
    setResolvedFlags(prev => {
      const next = new Set(prev)
      next.add(idx)
      return next
    })

    const flag = validationFlags[idx]
    if (flag) {
      addActivity({
        timestamp: getNowReadable(),
        action: 'Flag Resolved',
        description: `Resolved ${flag.severity} flag: ${flag.description}`,
        filing_ref: complianceType ?? 'N/A',
        icon: 'validate',
      })
    }
  }

  // Group fields by category
  const grouped: Record<string, { fields: ExtractedField[]; indices: number[] }> = {}
  extractedFields.forEach((f, i) => {
    const cat = f.category || 'Other'
    if (!grouped[cat]) grouped[cat] = { fields: [], indices: [] }
    grouped[cat].fields.push(f)
    grouped[cat].indices.push(i)
  })

  const errorFlags = validationFlags.filter((f) => f.severity === 'error')
  const unresolvedErrors = errorFlags.filter((_, i) => {
    const origIdx = validationFlags.indexOf(errorFlags[i] as ValidationFlag)
    return !resolvedFlags.has(origIdx)
  })
  const allErrorsResolved = unresolvedErrors.length === 0

  const totalErrors = validationFlags.filter(f => f.severity === 'error').length
  const totalWarnings = validationFlags.filter(f => f.severity === 'warning').length
  const totalInfo = validationFlags.filter(f => f.severity === 'info').length
  const sections = Array.isArray(draftDocument?.sections) ? draftDocument.sections : []
  const calculations = Array.isArray(draftDocument?.calculations) ? draftDocument.calculations : []

  return (
    <div className="flex-1 overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-6 py-4 border-b border-[hsl(20,18%,16%)] flex items-center justify-between flex-shrink-0">
        <div>
          <h1 className="font-serif text-xl tracking-wide text-[hsl(35,20%,90%)]">Review & Approve</h1>
          <p className="text-xs text-[hsl(35,15%,55%)] mt-1 font-sans">{draftDocument?.document_title ?? 'Compliance Document'} - {draftDocument?.assessment_period ?? ''}</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="px-4 py-2 rounded-lg text-sm font-sans bg-[hsl(20,20%,12%)] text-[hsl(35,15%,55%)] hover:bg-[hsl(20,18%,15%)] border border-[hsl(20,18%,16%)] transition-colors">
            Back to Dashboard
          </button>
          <button
            onClick={onFinalize}
            disabled={isFinalizing || !allErrorsResolved}
            className="px-5 py-2 rounded-lg text-sm font-sans font-semibold transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed bg-[hsl(35,20%,90%)] text-[hsl(20,30%,8%)] hover:bg-[hsl(35,20%,85%)] shadow-lg"
          >
            {isFinalizing ? (
              <span className="flex items-center gap-2"><FiRefreshCw className="w-4 h-4 animate-spin" /> Finalizing...</span>
            ) : (
              <span className="flex items-center gap-2"><FiCheck className="w-4 h-4" /> Approve & Finalize</span>
            )}
          </button>
        </div>
      </div>

      {!allErrorsResolved && (
        <div className="mx-6 mt-3 bg-[hsl(0,63%,31%)]/10 border border-[hsl(0,63%,31%)]/30 rounded-lg px-4 py-2 flex-shrink-0">
          <p className="text-xs text-[hsl(0,63%,45%)]"><FiAlertCircle className="inline w-3.5 h-3.5 mr-1" /> Resolve all error flags before finalizing ({unresolvedErrors.length} remaining)</p>
        </div>
      )}

      {errorMessage && (
        <div className="mx-6 mt-3 bg-[hsl(0,63%,31%)]/10 border border-[hsl(0,63%,31%)]/30 rounded-lg px-4 py-2 flex-shrink-0">
          <p className="text-xs text-[hsl(0,63%,45%)]"><FiAlertCircle className="inline w-3.5 h-3.5 mr-1" /> {errorMessage}</p>
        </div>
      )}

      {/* Three-panel layout */}
      <div className="flex-1 overflow-hidden flex gap-0">
        {/* Left: Extracted Data */}
        <div className="w-[34%] border-r border-[hsl(20,18%,16%)] flex flex-col">
          <div className="px-4 py-3 border-b border-[hsl(20,18%,16%)] flex-shrink-0">
            <h2 className="font-serif text-sm tracking-wide text-[hsl(36,60%,31%)]">Extracted Data</h2>
            <p className="text-xs text-[hsl(35,15%,55%)] mt-0.5">{extractedFields.length} fields extracted</p>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {Object.keys(grouped).length === 0 ? (
              <p className="text-sm text-[hsl(35,15%,55%)] text-center py-8">No extracted data available</p>
            ) : (
              Object.entries(grouped).map(([cat, data]) => (
                <div key={cat} className="bg-[hsl(20,25%,7%)] border border-[hsl(20,18%,16%)] rounded-lg overflow-hidden">
                  <button onClick={() => toggleCategory(cat)} className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-[hsl(20,18%,12%)] transition-colors">
                    <span className="text-xs font-semibold text-[hsl(36,60%,31%)] tracking-wide font-sans uppercase">{cat}</span>
                    {collapsedCategories.has(cat) ? <FiChevronDown className="w-3.5 h-3.5 text-[hsl(35,15%,55%)]" /> : <FiChevronUp className="w-3.5 h-3.5 text-[hsl(35,15%,55%)]" />}
                  </button>
                  {!collapsedCategories.has(cat) && (
                    <div className="px-3 pb-3 space-y-2">
                      {data.fields.map((field, fi) => (
                        <div key={fi} className="space-y-1">
                          <div className="flex items-center justify-between">
                            <label className="text-xs text-[hsl(35,15%,55%)] font-sans">{field.field_name}</label>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-sans ${field.confidence === 'High' ? 'bg-[hsl(120,30%,20%)] text-[hsl(120,40%,60%)]' : field.confidence === 'Medium' ? 'bg-[hsl(36,60%,31%)]/20 text-[hsl(36,60%,50%)]' : 'bg-[hsl(20,20%,12%)] text-[hsl(35,15%,55%)]'}`}>
                              {field.confidence}
                            </span>
                          </div>
                          <input
                            type="text"
                            value={field.field_value}
                            onChange={(e) => handleFieldEdit(data.indices[fi] as number, e.target.value)}
                            className="w-full px-2.5 py-1.5 text-sm bg-[hsl(20,20%,20%)] border border-[hsl(20,18%,16%)] rounded text-[hsl(35,20%,90%)] font-sans focus:outline-none focus:ring-1 focus:ring-[hsl(36,60%,31%)]"
                          />
                          <p className="text-[10px] text-[hsl(35,15%,55%)]/60 font-sans">{field.source_document}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Center: Validation Report */}
        <div className="w-[33%] border-r border-[hsl(20,18%,16%)] flex flex-col">
          <div className="px-4 py-3 border-b border-[hsl(20,18%,16%)] flex-shrink-0">
            <h2 className="font-serif text-sm tracking-wide text-[hsl(36,60%,31%)]">Validation Report</h2>
            <div className="flex gap-3 mt-1.5">
              <span className="flex items-center gap-1 text-xs"><span className="w-2 h-2 rounded-full bg-[hsl(0,63%,31%)]" />{totalErrors} errors</span>
              <span className="flex items-center gap-1 text-xs"><span className="w-2 h-2 rounded-full bg-[hsl(36,60%,31%)]" />{totalWarnings} warnings</span>
              <span className="flex items-center gap-1 text-xs"><span className="w-2 h-2 rounded-full bg-[hsl(20,20%,40%)]" />{totalInfo} info</span>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {validationFlags.length === 0 ? (
              <div className="text-center py-8">
                <FiCheck className="w-8 h-8 mx-auto mb-2 text-[hsl(120,40%,35%)]" />
                <p className="text-sm text-[hsl(35,15%,55%)]">No validation flags</p>
              </div>
            ) : (
              validationFlags.map((flag, i) => {
                const isResolved = resolvedFlags.has(i)
                return (
                  <div key={i} className={`bg-[hsl(20,25%,7%)] border rounded-lg p-3 ${isResolved ? 'border-[hsl(120,30%,25%)] opacity-60' : flag.severity === 'error' ? 'border-[hsl(0,63%,31%)]/40' : flag.severity === 'warning' ? 'border-[hsl(36,60%,31%)]/40' : 'border-[hsl(20,18%,16%)]'}`}>
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-sans font-semibold uppercase tracking-wider ${flag.severity === 'error' ? 'bg-[hsl(0,63%,31%)] text-white' : flag.severity === 'warning' ? 'bg-[hsl(36,60%,31%)] text-white' : 'bg-[hsl(20,20%,12%)] text-[hsl(35,15%,55%)]'}`}>
                          {flag.severity}
                        </span>
                        {isResolved && <FiCheck className="w-3.5 h-3.5 text-[hsl(120,40%,50%)]" />}
                      </div>
                      {!isResolved && (
                        <button onClick={() => resolveFlag(i)} className="text-xs px-2 py-1 rounded bg-[hsl(20,20%,12%)] text-[hsl(35,15%,55%)] hover:bg-[hsl(20,18%,15%)] hover:text-[hsl(35,20%,90%)] transition-colors font-sans">
                          Resolve
                        </button>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-[hsl(35,20%,90%)] mb-1 font-sans">{flag.field_reference}</p>
                    <p className="text-xs text-[hsl(35,15%,55%)] leading-relaxed font-sans mb-2">{flag.description}</p>
                    <div className="bg-[hsl(20,20%,12%)] rounded p-2">
                      <p className="text-[10px] text-[hsl(35,15%,55%)] font-sans"><span className="text-[hsl(36,60%,31%)]">Suggestion:</span> {flag.suggested_resolution}</p>
                    </div>
                    <p className="text-[10px] text-[hsl(35,15%,55%)]/50 mt-1.5 font-sans">{flag.rule_reference}</p>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Right: Draft Preview */}
        <div className="w-[33%] flex flex-col">
          <div className="px-4 py-3 border-b border-[hsl(20,18%,16%)] flex-shrink-0">
            <h2 className="font-serif text-sm tracking-wide text-[hsl(36,60%,31%)]">Draft Preview</h2>
            <p className="text-xs text-[hsl(35,15%,55%)] mt-0.5">{draftDocument?.form_type ?? 'Document'}</p>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {!draftDocument ? (
              <p className="text-sm text-[hsl(35,15%,55%)] text-center py-8">No draft generated</p>
            ) : (
              <div className="space-y-4">
                <div className="text-center border-b border-[hsl(20,18%,16%)] pb-4">
                  <h3 className="font-serif text-base text-[hsl(35,20%,90%)] tracking-wide">{draftDocument.document_title ?? 'Untitled'}</h3>
                  <p className="text-xs text-[hsl(35,15%,55%)] mt-1">{draftDocument.assessment_period ?? ''}</p>
                </div>

                {sections.map((sec, i) => (
                  <div key={i} className="space-y-1">
                    <h4 className="text-xs font-semibold text-[hsl(36,60%,31%)] tracking-wide font-sans">
                      {sec.section_number ? `${sec.section_number}. ` : ''}{sec.section_title ?? ''}
                    </h4>
                    <div className="text-xs text-[hsl(35,20%,90%)] leading-relaxed font-sans whitespace-pre-wrap">
                      {renderMarkdown(sec.content ?? '')}
                    </div>
                  </div>
                ))}

                {calculations.length > 0 && (
                  <div className="mt-4 border-t border-[hsl(20,18%,16%)] pt-4">
                    <h4 className="text-xs font-semibold text-[hsl(36,60%,31%)] tracking-wide font-sans mb-2 uppercase">Calculations</h4>
                    <div className="space-y-1.5">
                      {calculations.map((calc, i) => (
                        <div key={i} className="flex items-center justify-between py-1.5 px-2 bg-[hsl(20,20%,12%)] rounded text-xs font-sans">
                          <div>
                            <span className="text-[hsl(35,20%,90%)]">{calc.label ?? ''}</span>
                            {calc.formula && <span className="text-[hsl(35,15%,55%)]/50 ml-2">({calc.formula})</span>}
                          </div>
                          <span className="font-semibold text-[hsl(36,60%,31%)]">{calc.value ?? ''}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {draftDocument.notes && (
                  <div className="mt-3 bg-[hsl(36,60%,31%)]/10 border border-[hsl(36,60%,31%)]/20 rounded-lg p-3">
                    <p className="text-[10px] text-[hsl(36,60%,50%)] font-sans"><FiInfo className="inline w-3 h-3 mr-1" /> {draftDocument.notes}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Finalized Documents Screen ──
function FinalizedScreen({ docs, sampleData }: { docs: FinalizedDoc[]; sampleData: boolean }) {
  const [filterType, setFilterType] = useState<string>('')
  const [searchTerm, setSearchTerm] = useState('')

  const displayDocs = sampleData && docs.length === 0 ? SAMPLE_FINALIZED : docs
  const filtered = displayDocs.filter(d => {
    if (filterType && (d.compliance_type ?? '') !== filterType) return false
    if (searchTerm && !(d.document_title ?? '').toLowerCase().includes(searchTerm.toLowerCase()) && !(d.entity_name ?? '').toLowerCase().includes(searchTerm.toLowerCase())) return false
    return true
  })

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mb-6">
        <h1 className="font-serif text-2xl tracking-wide text-[hsl(35,20%,90%)]">Finalized Documents</h1>
        <p className="text-sm text-[hsl(35,15%,55%)] mt-1 font-sans leading-relaxed">Download and manage completed compliance filings</p>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 mb-6">
        <div className="relative flex-1 max-w-xs">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(35,15%,55%)]" />
          <input
            type="text"
            placeholder="Search documents..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[hsl(20,20%,20%)] border border-[hsl(20,18%,16%)] rounded-lg text-sm text-[hsl(35,20%,90%)] font-sans placeholder:text-[hsl(35,15%,55%)]/50 focus:outline-none focus:ring-1 focus:ring-[hsl(36,60%,31%)]"
          />
        </div>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="px-4 py-2 bg-[hsl(20,20%,20%)] border border-[hsl(20,18%,16%)] rounded-lg text-sm text-[hsl(35,20%,90%)] font-sans focus:outline-none focus:ring-1 focus:ring-[hsl(36,60%,31%)]"
        >
          <option value="">All Types</option>
          <option value="ITR">ITR</option>
          <option value="GST">GST</option>
          <option value="ROC">ROC</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-[hsl(20,25%,7%)] border border-[hsl(20,18%,16%)] rounded-lg overflow-hidden shadow-md">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[hsl(20,18%,16%)]">
                {['Filing Type', 'Document Title', 'Entity', 'Period', 'Date', 'Status', 'Actions'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-[hsl(35,15%,55%)] tracking-wide uppercase font-sans">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <FiFileText className="w-8 h-8 mx-auto mb-2 text-[hsl(35,15%,55%)]/30" />
                    <p className="text-sm text-[hsl(35,15%,55%)]">No finalized documents found</p>
                    <p className="text-xs text-[hsl(35,15%,55%)]/50 mt-1">Process and approve compliance documents to see them here</p>
                  </td>
                </tr>
              ) : (
                filtered.map((doc, i) => (
                  <tr key={i} className="border-b border-[hsl(20,18%,16%)] hover:bg-[hsl(20,20%,12%)] transition-colors">
                    <td className="px-4 py-3">
                      <span className="text-xs px-2 py-1 rounded bg-[hsl(36,60%,31%)]/20 text-[hsl(36,60%,50%)] font-sans font-semibold">{doc.compliance_type ?? ''}</span>
                    </td>
                    <td className="px-4 py-3 text-sm text-[hsl(35,20%,90%)] font-sans">{doc.document_title ?? 'Untitled'}</td>
                    <td className="px-4 py-3 text-sm text-[hsl(35,15%,55%)] font-sans">{doc.entity_name ?? '-'}</td>
                    <td className="px-4 py-3 text-sm text-[hsl(35,15%,55%)] font-sans">{doc.assessment_period ?? '-'}</td>
                    <td className="px-4 py-3 text-sm text-[hsl(35,15%,55%)] font-sans">{doc.generation_date ?? '-'}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-full font-sans ${doc.status === 'Finalized' ? 'bg-[hsl(120,30%,20%)] text-[hsl(120,40%,60%)]' : 'bg-[hsl(20,20%,12%)] text-[hsl(35,15%,55%)]'}`}>
                        {doc.status ?? 'Unknown'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {doc.file_url ? (
                        <a href={doc.file_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-[hsl(36,60%,31%)] hover:text-[hsl(36,60%,45%)] transition-colors font-sans">
                          <FiDownload className="w-3.5 h-3.5" /> Download
                        </a>
                      ) : (
                        <span className="text-xs text-[hsl(35,15%,55%)]/40 font-sans">No file</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Compliance Checklist for most recent */}
      {filtered.length > 0 && (
        <div className="mt-6 bg-[hsl(20,25%,7%)] border border-[hsl(20,18%,16%)] rounded-lg p-5 shadow-md">
          <h3 className="font-serif text-lg tracking-wide text-[hsl(35,20%,90%)] mb-4">Compliance Checklist</h3>
          <div className="space-y-2">
            {Array.isArray(filtered[0]?.compliance_checklist) && filtered[0].compliance_checklist.map((item, i) => (
              <div key={i} className="flex items-center gap-3 py-2 px-3 bg-[hsl(20,20%,12%)] rounded-lg">
                {item.status === 'passed' ? (
                  <FiCheck className="w-4 h-4 text-[hsl(120,40%,50%)] flex-shrink-0" />
                ) : (
                  <FiAlertCircle className="w-4 h-4 text-[hsl(0,63%,31%)] flex-shrink-0" />
                )}
                <span className="text-sm text-[hsl(35,20%,90%)] font-sans">{item.check_item ?? ''}</span>
                <span className={`ml-auto text-xs px-2 py-0.5 rounded font-sans ${item.status === 'passed' ? 'bg-[hsl(120,30%,20%)] text-[hsl(120,40%,60%)]' : 'bg-[hsl(0,63%,31%)]/20 text-[hsl(0,63%,45%)]'}`}>
                  {item.status ?? ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Activity Log Screen ──
function ActivityScreen({ log, sampleData }: { log: ActivityEntry[]; sampleData: boolean }) {
  const [searchTerm, setSearchTerm] = useState('')

  const displayLog = sampleData && log.length === 0 ? SAMPLE_ACTIVITY : log
  const filtered = displayLog.filter(e => {
    if (!searchTerm) return true
    return (e.action ?? '').toLowerCase().includes(searchTerm.toLowerCase()) ||
           (e.description ?? '').toLowerCase().includes(searchTerm.toLowerCase()) ||
           (e.filing_ref ?? '').toLowerCase().includes(searchTerm.toLowerCase())
  })

  const getIcon = (icon: string) => {
    switch (icon) {
      case 'extract': return <FiFileText className="w-4 h-4" />
      case 'validate': return <FiShield className="w-4 h-4" />
      case 'edit': return <FiEdit3 className="w-4 h-4" />
      case 'approve': return <FiCheck className="w-4 h-4" />
      case 'finalize': return <FiDownload className="w-4 h-4" />
      case 'upload': return <FiUpload className="w-4 h-4" />
      case 'process': return <FiRefreshCw className="w-4 h-4" />
      default: return <FiActivity className="w-4 h-4" />
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mb-6">
        <h1 className="font-serif text-2xl tracking-wide text-[hsl(35,20%,90%)]">Activity Log</h1>
        <p className="text-sm text-[hsl(35,15%,55%)] mt-1 font-sans leading-relaxed">Complete audit trail of all compliance actions</p>
      </div>

      <div className="relative max-w-sm mb-6">
        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(35,15%,55%)]" />
        <input
          type="text"
          placeholder="Search activity..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2 bg-[hsl(20,20%,20%)] border border-[hsl(20,18%,16%)] rounded-lg text-sm text-[hsl(35,20%,90%)] font-sans placeholder:text-[hsl(35,15%,55%)]/50 focus:outline-none focus:ring-1 focus:ring-[hsl(36,60%,31%)]"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16">
          <FiActivity className="w-10 h-10 mx-auto mb-3 text-[hsl(35,15%,55%)]/30" />
          <p className="text-sm text-[hsl(35,15%,55%)]">No activity recorded yet</p>
          <p className="text-xs text-[hsl(35,15%,55%)]/50 mt-1">Actions will appear here as you process documents</p>
        </div>
      ) : (
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-5 top-0 bottom-0 w-px bg-[hsl(20,18%,16%)]" />

          <div className="space-y-4">
            {filtered.map((entry, i) => (
              <div key={i} className="relative flex items-start gap-4 pl-3">
                <div className="relative z-10 flex-shrink-0 w-5 h-5 rounded-full bg-[hsl(20,25%,7%)] border-2 border-[hsl(36,60%,31%)] flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-[hsl(36,60%,31%)]" />
                </div>
                <div className="flex-1 bg-[hsl(20,25%,7%)] border border-[hsl(20,18%,16%)] rounded-lg p-4 shadow-md">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[hsl(36,60%,31%)]">{getIcon(entry.icon)}</span>
                      <span className="text-sm font-semibold text-[hsl(35,20%,90%)] font-sans">{entry.action}</span>
                    </div>
                    <span className="text-xs text-[hsl(35,15%,55%)] font-sans flex items-center gap-1">
                      <FiClock className="w-3 h-3" /> {entry.timestamp}
                    </span>
                  </div>
                  <p className="text-xs text-[hsl(35,15%,55%)] leading-relaxed font-sans">{entry.description}</p>
                  {entry.filing_ref && (
                    <span className="inline-block mt-2 text-[10px] px-2 py-0.5 bg-[hsl(20,20%,12%)] text-[hsl(35,15%,55%)] rounded font-sans">{entry.filing_ref}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Main Page ──
export default function Page() {
  // Navigation
  const [activeScreen, setActiveScreen] = useState<'dashboard' | 'review' | 'finalized' | 'activity'>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [sampleData, setSampleData] = useState(false)

  // Dashboard
  const [complianceType, setComplianceType] = useState<'ITR' | 'GST' | 'ROC' | null>(null)
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([])
  const [assetIds, setAssetIds] = useState<string[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [processingStep, setProcessingStep] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  // Review
  const [extractedFields, setExtractedFields] = useState<ExtractedField[]>([])
  const [validationFlags, setValidationFlags] = useState<ValidationFlag[]>([])
  const [resolvedFlags, setResolvedFlags] = useState<Set<number>>(new Set())
  const [draftDocument, setDraftDocument] = useState<DraftDocument | null>(null)
  const [metadata, setMetadata] = useState<any>(null)
  const [userEdits, setUserEdits] = useState<UserEdit[]>([])
  const [isFinalizing, setIsFinalizing] = useState(false)
  const [reviewError, setReviewError] = useState('')

  // Finalized Documents
  const [finalizedDocs, setFinalizedDocs] = useState<FinalizedDoc[]>([])

  // Activity Log
  const [activityLog, setActivityLog] = useState<ActivityEntry[]>([])

  // Agent status
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  const addActivity = useCallback((entry: ActivityEntry) => {
    setActivityLog(prev => [entry, ...prev])
  }, [])

  // Stats
  const flaggedCount = validationFlags.filter(f => f.severity === 'error' || f.severity === 'warning').length

  // ── Process & Draft Handler ──
  const handleProcess = useCallback(async () => {
    if (sampleData) {
      // Demo mode: populate with sample data
      setExtractedFields(SAMPLE_EXTRACTED_FIELDS)
      setValidationFlags(SAMPLE_FLAGS)
      setResolvedFlags(new Set())
      setDraftDocument(SAMPLE_DRAFT)
      setMetadata({ processed_at: getNowReadable(), total_documents: 4, processing_notes: 'Sample processing complete' })
      setUserEdits([])
      setActivityLog(SAMPLE_ACTIVITY)
      setActiveScreen('review')
      return
    }

    if (!complianceType || uploadedFiles.length === 0) return

    setIsProcessing(true)
    setErrorMessage('')
    setProcessingStep('Uploading documents...')

    addActivity({
      timestamp: getNowReadable(),
      action: 'Processing Started',
      description: `Initiated ${complianceType} compliance processing with ${uploadedFiles.length} document(s)`,
      filing_ref: `${complianceType}-${Date.now()}`,
      icon: 'process',
    })

    // Simulated step progression
    const steps = ['Extracting data...', 'Validating compliance rules...', 'Drafting document...']
    let stepIdx = 0
    const stepTimer = setInterval(() => {
      stepIdx++
      if (stepIdx < steps.length) {
        setProcessingStep(steps[stepIdx] ?? '')
      }
    }, 3000)

    try {
      setActiveAgentId(ORCHESTRATOR_ID)
      const fileDescs = uploadedFiles.map(f => f.name).join(', ')
      const message = `Process ${complianceType} compliance documents. Uploaded files: ${fileDescs}. Extract all relevant fields, validate against ${complianceType} regulations, and generate a draft filing document.`

      const result = await callAIAgent(message, ORCHESTRATOR_ID, { assets: assetIds })

      clearInterval(stepTimer)
      setActiveAgentId(null)

      if (result.success) {
        const data = result?.response?.result

        const fields = Array.isArray(data?.extraction_summary?.extracted_fields) ? data.extraction_summary.extracted_fields : []
        const flags = Array.isArray(data?.validation_report?.flags) ? data.validation_report.flags : []
        const draft: DraftDocument = {
          document_title: data?.draft_document?.document_title ?? 'Draft Document',
          form_type: data?.draft_document?.form_type ?? complianceType,
          assessment_period: data?.draft_document?.assessment_period ?? '',
          sections: Array.isArray(data?.draft_document?.sections) ? data.draft_document.sections : [],
          calculations: Array.isArray(data?.draft_document?.calculations) ? data.draft_document.calculations : [],
          notes: data?.draft_document?.notes ?? '',
        }

        setExtractedFields(fields)
        setValidationFlags(flags)
        setResolvedFlags(new Set())
        setDraftDocument(draft)
        setMetadata(data?.metadata ?? null)
        setUserEdits([])

        addActivity({
          timestamp: getNowReadable(),
          action: 'Extraction Complete',
          description: `Extracted ${fields.length} fields from ${data?.metadata?.total_documents ?? uploadedFiles.length} documents`,
          filing_ref: complianceType,
          icon: 'extract',
        })

        addActivity({
          timestamp: getNowReadable(),
          action: 'Validation Complete',
          description: `Found ${flags.filter((f: ValidationFlag) => f.severity === 'error').length} errors, ${flags.filter((f: ValidationFlag) => f.severity === 'warning').length} warnings, ${flags.filter((f: ValidationFlag) => f.severity === 'info').length} info flags`,
          filing_ref: complianceType,
          icon: 'validate',
        })

        addActivity({
          timestamp: getNowReadable(),
          action: 'Draft Generated',
          description: `Generated ${draft.document_title} with ${draft.sections.length} sections`,
          filing_ref: complianceType,
          icon: 'approve',
        })

        setActiveScreen('review')
      } else {
        setErrorMessage(result?.error ?? result?.response?.message ?? 'Processing failed. Please try again.')
      }
    } catch (e) {
      clearInterval(stepTimer)
      setActiveAgentId(null)
      setErrorMessage(e instanceof Error ? e.message : 'An unexpected error occurred')
    } finally {
      setIsProcessing(false)
      setProcessingStep('')
    }
  }, [complianceType, uploadedFiles, assetIds, sampleData, addActivity])

  // ── Finalize Handler ──
  const handleFinalize = useCallback(async () => {
    setIsFinalizing(true)
    setReviewError('')

    addActivity({
      timestamp: getNowReadable(),
      action: 'Approval Submitted',
      description: `User approved draft with ${userEdits.length} edits and ${resolvedFlags.size} resolved flags`,
      filing_ref: complianceType ?? 'N/A',
      icon: 'approve',
    })

    if (sampleData) {
      // Demo mode
      const sampleFinal: FinalizedDoc = {
        ...SAMPLE_FINALIZED[0] as FinalizedDoc,
        generation_date: new Date().toISOString().split('T')[0] ?? '',
      }
      setFinalizedDocs(prev => [sampleFinal, ...prev])
      addActivity({
        timestamp: getNowReadable(),
        action: 'Document Finalized',
        description: 'Generated finalized ITR-1 filing document (sample)',
        filing_ref: 'ITR-2024-001',
        icon: 'finalize',
      })
      setIsFinalizing(false)
      setActiveScreen('finalized')
      return
    }

    try {
      setActiveAgentId(FINALIZER_ID)

      const draftData = {
        compliance_type: complianceType,
        draft_document: draftDocument,
        extracted_fields: extractedFields,
        user_edits: userEdits,
        resolved_flags: validationFlags.filter((_, i) => resolvedFlags.has(i)).map((f, i) => ({
          flag: f.description,
          resolution: 'User resolved',
          resolved_at: getNowISO(),
        })),
      }

      const message = `Finalize the following compliance document for filing. Apply official formatting, embed audit trail, and generate the final document.\n\n${JSON.stringify(draftData)}`

      const result = await callAIAgent(message, FINALIZER_ID)
      setActiveAgentId(null)

      if (result.success) {
        const data = result?.response?.result
        const artifactFiles = Array.isArray(result?.module_outputs?.artifact_files) ? result.module_outputs.artifact_files : []

        const finalized: FinalizedDoc = {
          document_title: data?.document_title ?? draftDocument?.document_title ?? 'Finalized Document',
          form_type: data?.form_type ?? draftDocument?.form_type ?? '',
          compliance_type: data?.compliance_type ?? complianceType ?? '',
          assessment_period: data?.assessment_period ?? draftDocument?.assessment_period ?? '',
          entity_name: data?.entity_name ?? '',
          entity_id: data?.entity_id ?? '',
          generation_date: data?.generation_date ?? new Date().toISOString().split('T')[0] ?? '',
          final_document_content: Array.isArray(data?.final_document_content) ? data.final_document_content : [],
          calculations_summary: Array.isArray(data?.calculations_summary) ? data.calculations_summary : [],
          audit_trail: {
            extraction_timestamp: data?.audit_trail?.extraction_timestamp ?? '',
            validation_timestamp: data?.audit_trail?.validation_timestamp ?? '',
            approval_timestamp: data?.audit_trail?.approval_timestamp ?? getNowISO(),
            user_edits: Array.isArray(data?.audit_trail?.user_edits) ? data.audit_trail.user_edits : userEdits,
            validation_flags_resolved: Array.isArray(data?.audit_trail?.validation_flags_resolved) ? data.audit_trail.validation_flags_resolved : [],
          },
          compliance_checklist: Array.isArray(data?.compliance_checklist) ? data.compliance_checklist : [],
          status: data?.status ?? 'Finalized',
          file_url: artifactFiles[0]?.file_url ?? undefined,
          file_name: artifactFiles[0]?.name ?? undefined,
        }

        setFinalizedDocs(prev => [finalized, ...prev])

        addActivity({
          timestamp: getNowReadable(),
          action: 'Document Finalized',
          description: `Generated finalized ${finalized.form_type} filing document: ${finalized.document_title}`,
          filing_ref: finalized.compliance_type,
          icon: 'finalize',
        })

        setActiveScreen('finalized')
      } else {
        setReviewError(result?.error ?? result?.response?.message ?? 'Finalization failed. Please try again.')
      }
    } catch (e) {
      setActiveAgentId(null)
      setReviewError(e instanceof Error ? e.message : 'An unexpected error occurred')
    } finally {
      setIsFinalizing(false)
    }
  }, [complianceType, draftDocument, extractedFields, userEdits, resolvedFlags, validationFlags, sampleData, addActivity])

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[hsl(20,30%,4%)] text-[hsl(35,20%,90%)] flex">
        {/* Sidebar */}
        <Sidebar
          activeScreen={activeScreen}
          setActiveScreen={setActiveScreen}
          collapsed={sidebarCollapsed}
          setCollapsed={setSidebarCollapsed}
          pendingCount={isProcessing ? 1 : 0}
          completedCount={finalizedDocs.length + (sampleData ? SAMPLE_FINALIZED.length : 0)}
          flaggedCount={sampleData && validationFlags.length === 0 ? SAMPLE_FLAGS.filter(f => f.severity === 'error' || f.severity === 'warning').length : flaggedCount}
        />

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Top Bar */}
          <div className="flex-shrink-0 flex items-center justify-between px-6 py-3 border-b border-[hsl(20,18%,16%)] bg-[hsl(20,28%,6%)]">
            <div className="flex items-center gap-3">
              <span className="text-xs text-[hsl(35,15%,55%)] font-sans tracking-wide uppercase">
                {activeScreen === 'dashboard' ? 'Home' : activeScreen === 'review' ? 'Document Review' : activeScreen === 'finalized' ? 'Documents' : 'Audit Trail'}
              </span>
              {activeAgentId && (
                <span className="flex items-center gap-1.5 text-xs text-[hsl(36,60%,31%)] font-sans">
                  <span className="w-2 h-2 rounded-full bg-[hsl(36,60%,31%)] animate-pulse" />
                  {AGENTS.find(a => a.id === activeAgentId)?.name ?? 'Agent'} active
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <span className="text-xs text-[hsl(35,15%,55%)] font-sans">Sample Data</span>
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={sampleData}
                    onChange={(e) => setSampleData(e.target.checked)}
                    className="sr-only"
                  />
                  <div className={`w-9 h-5 rounded-full transition-colors duration-200 ${sampleData ? 'bg-[hsl(36,60%,31%)]' : 'bg-[hsl(20,20%,20%)]'}`}>
                    <div className={`w-4 h-4 rounded-full bg-[hsl(35,20%,90%)] shadow-md transition-transform duration-200 mt-0.5 ${sampleData ? 'ml-[18px]' : 'ml-0.5'}`} />
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* Screen Content */}
          {activeScreen === 'dashboard' && (
            <DashboardScreen
              complianceType={complianceType}
              setComplianceType={setComplianceType}
              uploadedFiles={uploadedFiles}
              setUploadedFiles={setUploadedFiles}
              assetIds={assetIds}
              setAssetIds={setAssetIds}
              isProcessing={isProcessing}
              processingStep={processingStep}
              onProcess={handleProcess}
              finalizedDocs={finalizedDocs}
              sampleData={sampleData}
              errorMessage={errorMessage}
              flaggedCount={sampleData && validationFlags.length === 0 ? SAMPLE_FLAGS.filter(f => f.severity === 'error' || f.severity === 'warning').length : flaggedCount}
            />
          )}

          {activeScreen === 'review' && (
            <ReviewScreen
              extractedFields={sampleData && extractedFields.length === 0 ? SAMPLE_EXTRACTED_FIELDS : extractedFields}
              setExtractedFields={setExtractedFields}
              validationFlags={sampleData && validationFlags.length === 0 ? SAMPLE_FLAGS : validationFlags}
              resolvedFlags={resolvedFlags}
              setResolvedFlags={setResolvedFlags}
              draftDocument={sampleData && !draftDocument ? SAMPLE_DRAFT : draftDocument}
              metadata={metadata}
              userEdits={userEdits}
              setUserEdits={setUserEdits}
              isFinalizing={isFinalizing}
              onFinalize={handleFinalize}
              onBack={() => setActiveScreen('dashboard')}
              errorMessage={reviewError}
              addActivity={addActivity}
              complianceType={complianceType}
            />
          )}

          {activeScreen === 'finalized' && (
            <FinalizedScreen
              docs={finalizedDocs}
              sampleData={sampleData}
            />
          )}

          {activeScreen === 'activity' && (
            <ActivityScreen
              log={activityLog}
              sampleData={sampleData}
            />
          )}
        </div>
      </div>
    </ErrorBoundary>
  )
}

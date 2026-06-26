import { 
  Plus, 
  Search, 
  MessageSquare, 
  Folder, 
  AlignLeft, 
  Share2, 
  BookOpen, 
  Settings, 
  ChevronRight,
  Hexagon
} from 'lucide-react'

export function CanvasSidebar() {
  const iconClass = "w-5 h-5 text-gray-500 hover:text-gray-900 transition-colors cursor-pointer"
  
  return (
    <div className="w-14 bg-white border-r border-gray-200 flex flex-col items-center py-4 z-20 shrink-0">
      {/* Logo Placeholder */}
      <div className="mb-6 cursor-pointer">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M2 17L12 22L22 17" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M2 12L12 17L22 12" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </div>

      <div className="flex flex-col gap-6 items-center flex-1">
        <Plus className={iconClass} />
        <Search className={iconClass} />
        <MessageSquare className={iconClass} />
        <Folder className={iconClass} />
        <AlignLeft className={iconClass} />
        <Share2 className={iconClass} />
        <Hexagon className={iconClass} />
        <BookOpen className={iconClass} />
      </div>

      <div className="flex flex-col gap-6 items-center mt-auto">
        <Settings className={iconClass} />
        <div className="p-2 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors border border-gray-200">
          <ChevronRight className="w-4 h-4 text-gray-600" />
        </div>
      </div>
    </div>
  )
}

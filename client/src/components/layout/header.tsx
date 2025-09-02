import { useAuth } from "@/hooks/use-auth";
import { useSidebar } from "@/hooks/use-sidebar";
import { Button } from "@/components/ui/button";
import { CheckButton } from "@/components/attendance/check-button";
import { useQuery } from "@tanstack/react-query";
import { Attendance } from "@shared/schema";
import { isToday } from "date-fns";
import { Menu, BellRing, Settings } from "lucide-react";

export function Header() {
  const { user } = useAuth();
  const { collapsed, toggleSidebar } = useSidebar();
  
  // Fetch today's attendance for check-in button
  const { data: myAttendance = [] } = useQuery<Attendance[]>({
    queryKey: ["/api/attendance", { userId: user?.id }],
    enabled: !!user,
  });
  
  // Check if user has checked in today
  const todayRecord = myAttendance.find(record => 
    isToday(new Date(record.date)) || isToday(new Date(record.checkInTime))
  );

  return (
    <header className="bg-white border-b border-slate-200 z-10">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center md:w-64">
          <Button 
            variant="ghost" 
            size="icon" 
            className="md:hidden" 
            onClick={toggleSidebar}
          >
            <Menu className="h-5 w-5" />
          </Button>
          <div className="md:hidden ml-2 font-semibold text-slate-900">HR Connect</div>
        </div>
        
        <div className="flex items-center ml-auto">
          {/* Check-in button - visible on larger screens */}
          <div className="hidden sm:block mr-6">
            <CheckButton currentAttendance={todayRecord} />
          </div>
          
          <div className="flex items-center space-x-4">
            <Button 
              variant="ghost" 
              size="icon" 
              className="relative text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            >
              <BellRing className="h-5 w-5" />
              <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
            </Button>
            <Button 
              variant="ghost" 
              size="icon" 
              className="text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            >
              <Settings className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}

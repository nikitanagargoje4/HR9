import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Form, 
  FormControl, 
  FormField, 
  FormItem, 
  FormLabel, 
  FormMessage 
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { User, Department } from "@shared/schema";
import { Loader2, ChevronLeft, ChevronRight, CalendarIcon, User as UserIcon, Building2, CreditCard, Upload, X } from "lucide-react";
import { format, differenceInYears, subYears } from "date-fns";
import { cn } from "@/lib/utils";

interface MultiStepEmployeeFormProps {
  employee?: User;
  departments: Department[];
  onSuccess: () => void;
}

export function MultiStepEmployeeForm({ employee, departments, onSuccess }: MultiStepEmployeeFormProps) {
  const { toast } = useToast();
  const isEditing = !!employee;
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 3;
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(employee?.photoUrl || null);
  
  // Create dynamic form schema based on editing state
  const formSchema = z.object({
    // Personal Information (Step 1)
    firstName: z.string().min(1, "First name is required"),
    lastName: z.string().min(1, "Last name is required"),
    email: z.string().email("Invalid email address"),
    phoneNumber: z.string().optional(),
    address: z.string().optional(),
    dateOfBirth: z.date().optional().refine((date) => {
      if (!date) return true; // Optional field
      const age = differenceInYears(new Date(), date);
      return age >= 20;
    }, {
      message: "Age must be more than 20"
    }),
    gender: z.enum(['male', 'female', 'other', 'prefer_not_to_say']).optional(),
    photoUrl: z.string().optional(),
    
    // Company Details (Step 2)
    username: z.string().min(3, "Username must be at least 3 characters"),
    password: isEditing 
      ? z.string().optional()
      : z.string().min(6, "Password must be at least 6 characters"),
    role: z.enum(['admin', 'hr', 'manager', 'employee']),
    departmentId: z.number().nullable(),
    position: z.string().optional(),
    joinDate: z.date().optional(),
    salary: z.number().min(1, "Salary must be greater than 0").optional(),
    
    // Bank Information (Step 3)
    bankAccountNumber: z.string().optional(),
    bankAccountHolderName: z.string().optional(),
    bankName: z.string().optional(),
    bankIFSCCode: z.string().optional(),
    bankAccountType: z.enum(['savings', 'current', 'salary']).optional(),
  });

  type FormValues = z.infer<typeof formSchema>;
  
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      firstName: employee?.firstName || "",
      lastName: employee?.lastName || "",
      email: employee?.email || "",
      phoneNumber: employee?.phoneNumber || "",
      address: employee?.address || "",
      dateOfBirth: employee?.dateOfBirth ? new Date(employee.dateOfBirth) : undefined,
      gender: employee?.gender || undefined,
      photoUrl: employee?.photoUrl || "",
      username: employee?.username || "",
      password: isEditing ? "" : "",
      role: employee?.role || "employee",
      departmentId: employee?.departmentId || null,
      position: employee?.position || "",
      joinDate: employee?.joinDate ? new Date(employee.joinDate) : undefined,
      salary: employee?.salary || undefined,
      bankAccountNumber: employee?.bankAccountNumber || "",
      bankAccountHolderName: employee?.bankAccountHolderName || "",
      bankName: employee?.bankName || "",
      bankIFSCCode: employee?.bankIFSCCode || "",
      bankAccountType: employee?.bankAccountType || undefined,
    },
  });

  // Calculate age from date of birth
  const calculateAge = (birthDate: Date | undefined): number | null => {
    if (!birthDate) return null;
    return differenceInYears(new Date(), birthDate);
  };

  // Watch the date of birth to calculate age
  const dateOfBirth = form.watch("dateOfBirth");
  const age = calculateAge(dateOfBirth);

  // Handle photo file selection and conversion to base64
  const handlePhotoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        toast({
          title: "Invalid file type",
          description: "Please select an image file (JPG, PNG, GIF)",
          variant: "destructive",
        });
        return;
      }
      
      // Validate file size (max 2MB)
      if (file.size > 2 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: "Please select an image smaller than 2MB",
          variant: "destructive",
        });
        return;
      }
      
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result as string;
        setSelectedPhoto(base64);
        form.setValue('photoUrl', base64);
      };
      reader.readAsDataURL(file);
    }
  };

  const removePhoto = () => {
    setSelectedPhoto(null);
    form.setValue('photoUrl', '');
  };

  // Create or update employee mutation
  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      console.log('Mutation function called with values:', values);
      
      if (isEditing) {
        // For editing, remove password if it's empty
        if (!values.password) {
          const { password, ...dataWithoutPassword } = values;
          console.log('Updating without password:', dataWithoutPassword);
          return await apiRequest(
            "PUT", 
            `/api/employees/${employee.id}`, 
            dataWithoutPassword
          );
        } else {
          console.log('Updating with password:', values);
          return await apiRequest(
            "PUT", 
            `/api/employees/${employee.id}`, 
            values
          );
        }
      } else {
        console.log('Creating new employee:', values);
        return await apiRequest("POST", "/api/register", values);
      }
    },
    onSuccess: () => {
      toast({
        title: isEditing ? "Employee updated" : "Employee created",
        description: isEditing 
          ? "Employee information has been updated successfully." 
          : "New employee has been created successfully.",
      });
      onSuccess();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const nextStep = async () => {
    const fieldsToValidate = getFieldsForStep(currentStep);
    const isValid = await form.trigger(fieldsToValidate);
    
    console.log(`Step ${currentStep} validation:`, { isValid, fieldsToValidate });
    
    if (isValid && currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
    } else if (!isValid) {
      console.log('Validation failed for step', currentStep);
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const onSubmit = (values: FormValues) => {
    console.log('onSubmit called', { values, currentStep, totalSteps, isEditing });
    
    // Only allow submission on the final step
    if (currentStep === totalSteps) {
      console.log('Submitting form...', values);
      mutation.mutate(values);
    } else {
      // If not on final step, go to next step instead
      console.log('Moving to next step...');
      nextStep();
    }
  };

  const getFieldsForStep = (step: number): (keyof FormValues)[] => {
    switch (step) {
      case 1:
        return ['firstName', 'lastName', 'email'];
      case 2:
        // For editing, password is optional, so don't validate it
        return isEditing ? ['username', 'role'] : ['username', 'password', 'role'];
      case 3:
        // Final step - validate all required fields for form submission
        return isEditing ? [] : [];
      default:
        return [];
    }
  };

  const stepVariants = {
    initial: { opacity: 0, x: 50 },
    in: { opacity: 1, x: 0 },
    out: { opacity: 0, x: -50 }
  };

  const stepTransition = {
    type: "tween",
    ease: "anticipate",
    duration: 0.5
  };

  const steps = [
    { number: 1, title: "Personal Information", icon: UserIcon },
    { number: 2, title: "Company Details", icon: Building2 },
    { number: 3, title: "Bank Information", icon: CreditCard },
  ];

  return (
    <div className="max-h-[80vh] overflow-y-auto px-1">
      {/* Progress Steps */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          {steps.map((step, index) => (
            <div key={step.number} className="flex items-center">
              <div className={cn(
                "flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all duration-300",
                currentStep >= step.number
                  ? "bg-teal-600 border-teal-600 text-white"
                  : "bg-white border-slate-300 text-slate-500"
              )}>
                <step.icon className="w-5 h-5" />
              </div>
              <div className="ml-3">
                <div className={cn(
                  "text-sm font-medium transition-colors duration-300",
                  currentStep >= step.number ? "text-teal-600" : "text-slate-500"
                )}>
                  Step {step.number}
                </div>
                <div className="text-xs text-slate-500">{step.title}</div>
              </div>
              {index < steps.length - 1 && (
                <div className={cn(
                  "w-12 h-0.5 mx-4 transition-colors duration-300",
                  currentStep > step.number ? "bg-teal-600" : "bg-slate-200"
                )} />
              )}
            </div>
          ))}
        </div>
      </div>

      <Form {...form}>
        <form 
          onSubmit={(e) => {
            e.preventDefault();
            form.handleSubmit(onSubmit)(e);
          }}
          onKeyDown={(e) => {
            // Prevent form submission on Enter key unless on final step
            if (e.key === 'Enter' && currentStep < totalSteps) {
              e.preventDefault();
              nextStep();
            }
          }}
          className="space-y-6"
        >
          <AnimatePresence mode="wait">
            {/* Step 1: Personal Information */}
            {currentStep === 1 && (
              <motion.div
                key="step1"
                initial="initial"
                animate="in"
                exit="out"
                variants={stepVariants}
                transition={stepTransition}
                className="space-y-4"
              >
                <div className="border-b border-slate-200 pb-4">
                  <h3 className="text-lg font-semibold text-slate-900 flex items-center">
                    <UserIcon className="w-5 h-5 mr-2 text-teal-600" />
                    Personal Information
                  </h3>
                  <p className="text-sm text-slate-500 mt-1">Basic personal details about the employee</p>
                </div>

                {/* Photo Upload Section */}
                <div className="flex flex-col items-center space-y-4">
                  <div className="text-sm font-medium text-slate-700">Employee Photo (Optional)</div>
                  
                  {selectedPhoto ? (
                    <div className="relative">
                      <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-slate-300">
                        <img 
                          src={selectedPhoto} 
                          alt="Employee photo" 
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={removePhoto}
                        className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="w-24 h-24 rounded-full bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center">
                      <Upload className="w-6 h-6 text-slate-400" />
                    </div>
                  )}
                  
                  <div className="flex items-center space-x-2">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoChange}
                      className="hidden"
                      id="photo-upload"
                    />
                    <label
                      htmlFor="photo-upload"
                      className="px-3 py-1.5 text-sm bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded cursor-pointer transition-colors"
                    >
                      {selectedPhoto ? 'Change Photo' : 'Upload Photo'}
                    </label>
                    {selectedPhoto && (
                      <button
                        type="button"
                        onClick={removePhoto}
                        className="px-3 py-1.5 text-sm text-red-600 hover:text-red-700 transition-colors"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 text-center">
                    Upload a photo (JPG, PNG, GIF) • Max size: 2MB
                  </p>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name *</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter first name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="lastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last Name *</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter last name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address *</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="Enter email address" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="dateOfBirth"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Date of Birth</FormLabel>
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                className={cn(
                                  "w-full pl-3 text-left font-normal",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                {field.value ? format(field.value, "PPP") : "Select date"}
                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={field.value}
                              onSelect={field.onChange}
                              disabled={(date) => {
                                const today = new Date();
                                const twentyYearsAgo = subYears(today, 20);
                                return date > twentyYearsAgo || date < new Date("1900-01-01");
                              }}
                              yearRange={{ from: 1950, to: 2002 }}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                        {age !== null && (
                          <p className="text-sm text-green-600 mt-1">
                            Age: {age} years
                          </p>
                        )}
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="gender"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Gender</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select gender" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="male">Male</SelectItem>
                            <SelectItem value="female">Female</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                            <SelectItem value="prefer_not_to_say">Prefer not to say</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <FormField
                  control={form.control}
                  name="phoneNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter phone number" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Address</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Enter full address" 
                          className="min-h-[80px] resize-none"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </motion.div>
            )}

            {/* Step 2: Company Details */}
            {currentStep === 2 && (
              <motion.div
                key="step2"
                initial="initial"
                animate="in"
                exit="out"
                variants={stepVariants}
                transition={stepTransition}
                className="space-y-4"
              >
                <div className="border-b border-slate-200 pb-4">
                  <h3 className="text-lg font-semibold text-slate-900 flex items-center">
                    <Building2 className="w-5 h-5 mr-2 text-teal-600" />
                    Company Details
                  </h3>
                  <p className="text-sm text-slate-500 mt-1">Role, department and employment information</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="username"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Username *</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter username" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {isEditing ? "New Password (optional)" : "Password *"}
                        </FormLabel>
                        <FormControl>
                          <Input 
                            type="password" 
                            placeholder={isEditing ? "Leave blank to keep current" : "Enter password"} 
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="role"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Role *</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select role" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="admin">Admin</SelectItem>
                            <SelectItem value="hr">HR</SelectItem>
                            <SelectItem value="manager">Manager</SelectItem>
                            <SelectItem value="employee">Employee</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="departmentId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Department</FormLabel>
                        <Select 
                          value={field.value?.toString() || "none"} 
                          onValueChange={(value) => field.onChange(value === "none" ? null : parseInt(value))}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select department" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="none">No Department</SelectItem>
                            {departments.map((department) => (
                              <SelectItem key={department.id} value={department.id.toString()}>
                                {department.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="position"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Designation/Position</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter position or job title" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="joinDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Date of Joining (DOJ)</FormLabel>
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                className={cn(
                                  "w-full pl-3 text-left font-normal",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                {field.value ? format(field.value, "PPP") : "Select date"}
                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={field.value}
                              onSelect={field.onChange}
                              disabled={(date) => date > new Date()}
                              yearRange={{ from: 2022, to: new Date().getFullYear() + 2 }}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="salary"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Salary (₹)</FormLabel>
                      <FormControl>
                        <Input 
                          type="number" 
                          placeholder="Enter salary in rupees" 
                          {...field}
                          value={field.value || ""}
                          onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </motion.div>
            )}

            {/* Step 3: Bank Information */}
            {currentStep === 3 && (
              <motion.div
                key="step3"
                initial="initial"
                animate="in"
                exit="out"
                variants={stepVariants}
                transition={stepTransition}
                className="space-y-4"
              >
                <div className="border-b border-slate-200 pb-4">
                  <h3 className="text-lg font-semibold text-slate-900 flex items-center">
                    <CreditCard className="w-5 h-5 mr-2 text-teal-600" />
                    Bank Information
                  </h3>
                  <p className="text-sm text-slate-500 mt-1">Banking details for salary processing</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="bankAccountNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Bank Account Number</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter account number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="bankAccountHolderName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Account Holder Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter account holder name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="bankName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Bank Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter bank name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="bankIFSCCode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>IFSC Code</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter IFSC code" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="bankAccountType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Account Type</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select account type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="savings">Savings</SelectItem>
                          <SelectItem value="current">Current</SelectItem>
                          <SelectItem value="salary">Salary</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </motion.div>
            )}
          </AnimatePresence>
          
          {/* Form Navigation */}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-between sm:space-x-3 space-y-3 space-y-reverse sm:space-y-0 pt-6 border-t border-slate-200">
            <div className="flex space-x-3">
              <Button 
                type="button" 
                variant="outline" 
                onClick={onSuccess}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              
              {currentStep > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={prevStep}
                  className="w-full sm:w-auto"
                >
                  <ChevronLeft className="w-4 h-4 mr-2" />
                  Previous
                </Button>
              )}
            </div>

            <div className="flex space-x-3">
              {currentStep < totalSteps ? (
                <Button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    console.log(`Next button clicked on step ${currentStep}`);
                    nextStep();
                  }}
                  className="w-full sm:w-auto bg-teal-600 hover:bg-teal-700"
                >
                  Next
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              ) : (
                <Button 
                  type="submit"
                  className="w-full sm:w-auto bg-teal-600 hover:bg-teal-700"
                  disabled={mutation.isPending}
                  onClick={(e) => {
                    console.log('Submit button clicked', { currentStep, totalSteps, isEditing });
                    console.log('Form values:', form.getValues());
                    console.log('Form errors:', form.formState.errors);
                  }}
                >
                  {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {isEditing ? "Update Employee" : "Create Employee"}
                </Button>
              )}
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}
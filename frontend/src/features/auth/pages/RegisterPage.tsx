import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeError } from "@/lib/api/errors";
import { roleHome, useAuth } from "../auth-context";
import { registerSchema, type RegisterValues } from "../schemas";
import { AuthLayout } from "../components/AuthLayout";

export function RegisterPage({ role }: { role: "student" | "recruiter" }) {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });

  async function onSubmit(values: RegisterValues) {
    setServerError(null);
    try {
      const user = await registerUser({
        full_name: values.full_name,
        email: values.email,
        password: values.password,
        role,
      });
      navigate(roleHome(user.role), { replace: true });
    } catch (error) {
      setServerError(normalizeError(error).message);
    }
  }

  const isStudent = role === "student";

  return (
    <AuthLayout
      title={isStudent ? "Create your student account" : "Create your recruiter account"}
      subtitle={
        isStudent
          ? "Build your profile, upload resumes and start applying with confidence."
          : "Publish opportunities and manage your hiring pipeline in one place."
      }
      footer={
        <span>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
          {" · "}
          {isStudent ? (
            <Link to="/register/recruiter" className="font-medium text-primary hover:underline">
              Recruiter signup
            </Link>
          ) : (
            <Link to="/register/student" className="font-medium text-primary hover:underline">
              Student signup
            </Link>
          )}
        </span>
      }
    >
      <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
        {serverError ? <Alert>{serverError}</Alert> : null}

        <div className="space-y-2">
          <Label htmlFor="full_name">Full name</Label>
          <Input
            id="full_name"
            autoComplete="name"
            placeholder="Alex Morgan"
            aria-invalid={Boolean(errors.full_name)}
            {...register("full_name")}
          />
          {errors.full_name ? (
            <p className="text-xs text-destructive">{errors.full_name.message}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Work or personal email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email)}
            {...register("email")}
          />
          {errors.email ? <p className="text-xs text-destructive">{errors.email.message}</p> : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              aria-invalid={Boolean(errors.password)}
              className="pr-10"
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password ? (
            <p className="text-xs text-destructive">{errors.password.message}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Use 8+ characters with upper and lower case letters and a number.
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirm_password">Confirm password</Label>
          <Input
            id="confirm_password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Repeat your password"
            aria-invalid={Boolean(errors.confirm_password)}
            {...register("confirm_password")}
          />
          {errors.confirm_password ? (
            <p className="text-xs text-destructive">{errors.confirm_password.message}</p>
          ) : null}
        </div>

        <Button type="submit" className="w-full" loading={isSubmitting}>
          Create account
        </Button>
        <p className="text-xs leading-relaxed text-muted-foreground">
          By creating an account you agree to use CareerSphere responsibly and to keep your account
          credentials secure.
        </p>
      </form>
    </AuthLayout>
  );
}

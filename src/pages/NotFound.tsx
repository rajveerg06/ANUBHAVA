import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background">
      <Card className="max-w-md mx-auto shadow-divine">
        <CardContent className="pt-12 pb-8 text-center">
          <div className="space-y-6">
            <div>
              <h1 className="text-6xl font-bold bg-gradient-sunrise bg-clip-text text-transparent mb-2">404</h1>
              <p className="text-xl text-foreground font-semibold">Page Not Found</p>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              Oops! The page you're looking for doesn't exist or has been moved.
            </p>
            <a href="/" className="inline-block">
              <Button size="lg" className="w-full">
                Return to Home
              </Button>
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default NotFound;

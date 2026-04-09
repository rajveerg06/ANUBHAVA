import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Save, Settings, Database, Mail, Shield, Globe } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

export const FacilitatorPlatformSettings = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);

  const [settings, setSettings] = useState({
    platformName: "Anubhava Mandapa",
    supportEmail: "support@anubhavamandapa.org",
    maxSessionDuration: 120,
    enablePublicRegistration: true,
    enableAIFeatures: true,
    requireEmailVerification: true,
    allowAnonymousQuestions: true,
    maintenanceMode: false,
    platformDescription: "A spiritual platform connecting devotees with swamis",
  });

  const handleSave = async () => {
    setIsSaving(true);
    
    // Simulate saving (in a real app, this would save to database)
    setTimeout(() => {
      toast({
        title: "Settings saved",
        description: "Platform settings have been updated successfully.",
      });
      setIsSaving(false);
    }, 1000);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Settings className="h-6 w-6" />
        <h2 className="text-2xl font-bold">Platform Settings</h2>
      </div>

      {/* General Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5" />
            General Settings
          </CardTitle>
          <CardDescription>
            Configure basic platform information
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="platformName">Platform Name</Label>
            <Input
              id="platformName"
              value={settings.platformName}
              onChange={(e) => setSettings({ ...settings, platformName: e.target.value })}
              placeholder="Enter platform name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="platformDescription">Platform Description</Label>
            <Textarea
              id="platformDescription"
              value={settings.platformDescription}
              onChange={(e) => setSettings({ ...settings, platformDescription: e.target.value })}
              placeholder="Describe your platform"
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="supportEmail">Support Email</Label>
            <Input
              id="supportEmail"
              type="email"
              value={settings.supportEmail}
              onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
              placeholder="support@example.com"
            />
          </div>
        </CardContent>
      </Card>

      {/* Session Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Session Configuration
          </CardTitle>
          <CardDescription>
            Manage session-related settings
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="maxSessionDuration">Maximum Session Duration (minutes)</Label>
            <Input
              id="maxSessionDuration"
              type="number"
              value={settings.maxSessionDuration}
              onChange={(e) => setSettings({ ...settings, maxSessionDuration: parseInt(e.target.value) })}
              placeholder="120"
            />
            <p className="text-sm text-muted-foreground">
              Maximum allowed duration for live sessions
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Security & Access Control */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Security & Access Control
          </CardTitle>
          <CardDescription>
            Configure security and access settings
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Public Registration</Label>
              <p className="text-sm text-muted-foreground">
                Allow users to register without invitation
              </p>
            </div>
            <Switch
              checked={settings.enablePublicRegistration}
              onCheckedChange={(checked) => 
                setSettings({ ...settings, enablePublicRegistration: checked })
              }
            />
          </div>
          <Separator />
          
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Email Verification Required</Label>
              <p className="text-sm text-muted-foreground">
                Users must verify email before accessing platform
              </p>
            </div>
            <Switch
              checked={settings.requireEmailVerification}
              onCheckedChange={(checked) => 
                setSettings({ ...settings, requireEmailVerification: checked })
              }
            />
          </div>
          <Separator />

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Allow Anonymous Questions</Label>
              <p className="text-sm text-muted-foreground">
                Users can submit questions anonymously
              </p>
            </div>
            <Switch
              checked={settings.allowAnonymousQuestions}
              onCheckedChange={(checked) => 
                setSettings({ ...settings, allowAnonymousQuestions: checked })
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* AI Features */}
      <Card>
        <CardHeader>
          <CardTitle>AI Features</CardTitle>
          <CardDescription>
            Enable or disable AI-powered features
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Enable AI Features</Label>
              <p className="text-sm text-muted-foreground">
                AI question analysis, scripture assistance, etc.
              </p>
            </div>
            <Switch
              checked={settings.enableAIFeatures}
              onCheckedChange={(checked) => 
                setSettings({ ...settings, enableAIFeatures: checked })
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* Maintenance */}
      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="text-destructive">Maintenance Mode</CardTitle>
          <CardDescription>
            Put the platform in maintenance mode (users won't be able to access)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Enable Maintenance Mode</Label>
              <p className="text-sm text-muted-foreground">
                Platform will show maintenance message to users
              </p>
            </div>
            <Switch
              checked={settings.maintenanceMode}
              onCheckedChange={(checked) => 
                setSettings({ ...settings, maintenanceMode: checked })
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => window.location.reload()}>
          Cancel
        </Button>
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="mr-2 h-4 w-4" />
              Save Settings
            </>
          )}
        </Button>
      </div>
    </div>
  );
};

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CheckCircle, XCircle } from "lucide-react";

// Typed organization with creator profile
interface OrganizationWithCreator {
  id: string;
  name: string;
  description?: string | null;
  location?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  website?: string | null;
  founded_year?: number | null;
  status: string;
  created_at?: string;
  profiles?: { full_name?: string; email?: string } | null;
}

export const OrganizationApproval = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: pendingOrgs, isLoading } = useQuery({
    queryKey: ['pending-organizations'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('organizations')
        .select('*, profiles:created_by(full_name, email)')
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as OrganizationWithCreator[];
    },
  });

  const approveOrgMutation = useMutation({
    mutationFn: async (orgId: string) => {
      const { error } = await supabase
        .from('organizations')
        .update({ status: 'approved' })
        .eq('id', orgId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending-organizations'] });
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      toast({
        title: "Organization Approved",
        description: "The organization has been approved successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const rejectOrgMutation = useMutation({
    mutationFn: async (orgId: string) => {
      const { error } = await supabase
        .from('organizations')
        .update({ status: 'rejected' })
        .eq('id', orgId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending-organizations'] });
      toast({
        title: "Organization Rejected",
        description: "The organization has been rejected.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!pendingOrgs || pendingOrgs.length === 0) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-center text-muted-foreground">
            No organizations pending approval
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {pendingOrgs.map((org) => (
        <Card key={org.id}>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle>{org.name}</CardTitle>
                <CardDescription>
                  Submitted by: {org.profiles?.full_name} ({org.profiles?.email})
                </CardDescription>
              </div>
              <Badge variant="secondary">Pending</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2 text-sm">
              {org.description && (
                <div>
                  <span className="font-semibold">Description:</span> {org.description}
                </div>
              )}
              {org.location && (
                <div>
                  <span className="font-semibold">Location:</span> {org.location}
                </div>
              )}
              {org.contact_email && (
                <div>
                  <span className="font-semibold">Contact Email:</span> {org.contact_email}
                </div>
              )}
              {org.contact_phone && (
                <div>
                  <span className="font-semibold">Contact Phone:</span> {org.contact_phone}
                </div>
              )}
              {org.website && (
                <div>
                  <span className="font-semibold">Website:</span>{" "}
                  <a href={org.website} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                    {org.website}
                  </a>
                </div>
              )}
              {org.founded_year && (
                <div>
                  <span className="font-semibold">Founded:</span> {org.founded_year}
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <Button
                onClick={() => approveOrgMutation.mutate(org.id)}
                disabled={approveOrgMutation.isPending || rejectOrgMutation.isPending}
                className="gap-2"
              >
                <CheckCircle className="h-4 w-4" />
                Approve
              </Button>
              <Button
                variant="destructive"
                onClick={() => rejectOrgMutation.mutate(org.id)}
                disabled={approveOrgMutation.isPending || rejectOrgMutation.isPending}
                className="gap-2"
              >
                <XCircle className="h-4 w-4" />
                Reject
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface EditingUser {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  role: string;
  language_preference?: string;
  organization_id?: string | null;
}

interface Organization {
  id: string;
  name: string;
}

interface EditUserDialogProps {
  editingUser: EditingUser | null;
  setEditingUser: (user: EditingUser | null) => void;
  organizations: Organization[];
  onSave: (userData: EditingUser) => void;
  isLoading?: boolean;
}

export function EditUserDialog({
  editingUser,
  setEditingUser,
  organizations,
  onSave,
  isLoading = false,
}: EditUserDialogProps) {
  const [localUser, setLocalUser] = useState<EditingUser | null>(null);

  // Reset local state when editingUser changes
  useEffect(() => {
    if (editingUser) {
      setLocalUser({ ...editingUser }); // Create a copy to avoid reference issues
    } else {
      setLocalUser(null); // Reset when dialog closes
    }
  }, [editingUser]);

  if (!editingUser || !localUser) return null;

  const handleSave = () => {
    if (localUser) {
      onSave(localUser);
    }
  };

  return (
    <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit User</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="edit-full-name">Full Name</Label>
            <Input
              id="edit-full-name"
              value={localUser.full_name}
              onChange={(e) =>
                setLocalUser({ ...localUser, full_name: e.target.value })
              }
              placeholder="Full Name"
            />
          </div>
          <div>
            <Label htmlFor="edit-email">Email</Label>
            <Input
              id="edit-email"
              type="email"
              value={localUser.email}
              onChange={(e) =>
                setLocalUser({ ...localUser, email: e.target.value })
              }
              placeholder="Email"
            />
          </div>
          <div>
            <Label htmlFor="edit-role">Role</Label>
            <Select
              value={localUser.role}
              onValueChange={(value) =>
                setLocalUser({ ...localUser, role: value })
              }
            >
              <SelectTrigger id="edit-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="seeker">Seeker</SelectItem>
                <SelectItem value="swamiji">Swamiji</SelectItem>
                <SelectItem value="speaker">Speaker</SelectItem>
                <SelectItem value="organization_admin">Organization Admin</SelectItem>
                <SelectItem value="facilitator">Facilitator</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="edit-language">Language Preference</Label>
            <Select
              value={localUser.language_preference || "english"}
              onValueChange={(value) =>
                setLocalUser({ ...localUser, language_preference: value })
              }
            >
              <SelectTrigger id="edit-language">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="english">English</SelectItem>
                <SelectItem value="tamil">Tamil</SelectItem>
                <SelectItem value="hindi">Hindi</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="edit-organization">Organization</Label>
            <Select
              value={localUser.organization_id || "none"}
              onValueChange={(value) =>
                setLocalUser({
                  ...localUser,
                  organization_id: value === "none" ? null : value,
                })
              }
            >
              <SelectTrigger id="edit-organization">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No Organization</SelectItem>
                {organizations.map((org) => (
                  <SelectItem key={org.id} value={org.id}>
                    {org.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setEditingUser(null)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isLoading}>
              {isLoading ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

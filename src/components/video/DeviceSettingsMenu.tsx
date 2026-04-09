import React, { useState, useEffect } from 'react';
import { useMediaDeviceSelect } from '@livekit/components-react';
import { Settings } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';

export function DeviceSettingsMenu() {
  // Check browser compatibility for media devices
  const isMediaDevicesSupported = React.useMemo(() => {
    return !!(navigator && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }, []);

  // Call hooks unconditionally; we'll guard usage by `isMediaDevicesSupported`
  const audioResult = useMediaDeviceSelect({ kind: 'audioinput' });
  const videoResult = useMediaDeviceSelect({ kind: 'videoinput' });

  const audioInputDevices = (audioResult?.devices ?? []) as Array<{ deviceId: string; label?: string }>;
  const activeAudioInputId = audioResult?.activeDeviceId ?? '';
  const setActiveAudioInput = (audioResult?.setActiveMediaDevice as ((id: string) => void) | undefined) ?? (() => {});

  const videoInputDevices = (videoResult?.devices ?? []) as Array<{ deviceId: string; label?: string }>;
  const activeVideoInputId = videoResult?.activeDeviceId ?? '';
  const setActiveVideoInput = (videoResult?.setActiveMediaDevice as ((id: string) => void) | undefined) ?? (() => {});

  const [open, setOpen] = useState(false);

  const handleAudioChange = (deviceId: string) => {
    setActiveAudioInput(deviceId);
  };

  const handleVideoChange = (deviceId: string) => {
    setActiveVideoInput(deviceId);
  };

  if (!isMediaDevicesSupported) {
    return null; // Don't render device settings if not supported
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className="lk-button"
          title="Device settings"
          aria-label="Device settings"
        >
          <Settings className="h-5 w-5" />
        </button>
      </PopoverTrigger>
      <PopoverContent 
        className="w-80" 
        align="end" 
        side="top"
        sideOffset={8}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="microphone-select" className="text-sm font-medium">
              Microphone
            </Label>
            <Select
              value={activeAudioInputId}
              onValueChange={handleAudioChange}
            >
              <SelectTrigger id="microphone-select" className="w-full">
                <SelectValue placeholder="Select microphone" />
              </SelectTrigger>
              <SelectContent>
                {audioInputDevices && audioInputDevices.length > 0 ? (
                  audioInputDevices.map((device) => (
                    <SelectItem key={device.deviceId} value={device.deviceId}>
                      {device.label || `Microphone ${device.deviceId.substring(0, 8)}`}
                    </SelectItem>
                  ))
                ) : (
                  <SelectItem value="" disabled>
                    No microphones found
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="camera-select" className="text-sm font-medium">
              Camera
            </Label>
            <Select
              value={activeVideoInputId}
              onValueChange={handleVideoChange}
            >
              <SelectTrigger id="camera-select" className="w-full">
                <SelectValue placeholder="Select camera" />
              </SelectTrigger>
              <SelectContent>
                {videoInputDevices && videoInputDevices.length > 0 ? (
                  videoInputDevices.map((device) => (
                    <SelectItem key={device.deviceId} value={device.deviceId}>
                      {device.label || `Camera ${device.deviceId.substring(0, 8)}`}
                    </SelectItem>
                  ))
                ) : (
                  <SelectItem value="" disabled>
                    No cameras found
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

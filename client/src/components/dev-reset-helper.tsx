import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Copy, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface DevResetHelperProps {
  resetUrl?: string;
  isVisible: boolean;
}

export function DevResetHelper({ resetUrl, isVisible }: DevResetHelperProps) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  if (!isVisible || !resetUrl) return null;

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(resetUrl);
      setCopied(true);
      toast({
        title: "Copied!",
        description: "Reset URL copied to clipboard",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast({
        title: "Copy failed",
        description: "Please copy the URL manually",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="mt-4 border-orange-200 bg-orange-50">
      <CardHeader>
        <CardTitle className="text-orange-800 text-sm">Development Mode</CardTitle>
        <CardDescription className="text-orange-700">
          Email service unavailable. Use this direct reset link for testing:
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input 
            value={resetUrl} 
            readOnly 
            className="font-mono text-xs bg-white"
          />
          <Button 
            onClick={copyToClipboard}
            variant="outline"
            size="sm"
            className="shrink-0"
          >
            {copied ? "Copied!" : <Copy className="h-4 w-4" />}
          </Button>
        </div>
        <Button 
          onClick={() => window.open(resetUrl, '_blank')}
          variant="outline" 
          size="sm"
          className="w-full"
        >
          <ExternalLink className="mr-2 h-4 w-4" />
          Open Reset Page
        </Button>
      </CardContent>
    </Card>
  );
}
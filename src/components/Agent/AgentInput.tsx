import { useState } from 'react';
import { Box, IconButton, InputBase, Typography, alpha, Select, MenuItem, Tooltip, Switch } from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import SmartToyIcon from '@mui/icons-material/SmartToy';

interface AgentInputProps {
  disabled?: boolean;
  onSend: (text: string) => void;
  modelOptions?: { id: string; name: string }[];
  selectedModel?: string;
  onModelChange?: (model: string) => void;
  autoCollapse?: boolean;
  onAutoCollapseChange?: (v: boolean) => void;
}

export default function AgentInput({ disabled, onSend, modelOptions, selectedModel, onModelChange, autoCollapse, onAutoCollapseChange }: AgentInputProps) {
  const [value, setValue] = useState('');


  const doSend = () => {
    const text = value.trim();
    if (!text || disabled) return;
    onSend(text);
    setValue('');
  };


  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        px: 1.5,
        py: 1,
        borderTop: '1px solid',
        borderColor: (t) => alpha(t.palette.divider, 0.8),
      }}
    >
      {/* 模型选择行（对齐 dsh-edge composer 的模型选择器） */}
      {modelOptions && modelOptions.length > 0 && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.25 }}>
          <SmartToyIcon sx={{ fontSize: 14, color: 'text.disabled', flexShrink: 0 }} />
          <Select
            size="small"
            value={selectedModel || ''}
            disabled={disabled}
            onChange={(e) => onModelChange?.(e.target.value)}
            displayEmpty
            renderValue={(v) => {
              const opt = modelOptions.find((o) => o.id === v);
              return opt ? opt.name : '选择模型';
            }}
            sx={{
              minWidth: 150,
              maxWidth: 260,
              height: 26,
              fontSize: '0.78rem',
              borderRadius: 2,
              bgcolor: (t) => alpha(t.palette.text.primary, 0.03),
              '& .MuiOutlinedInput-notchedOutline': {
                border: '1px solid',
                borderColor: (t) => alpha(t.palette.divider, 0.6),
              },
              '& .MuiSelect-select': { py: 0.5, pr: 3.5, display: 'flex', alignItems: 'center' },
            }}
          >
            {modelOptions.map((o) => (
              <MenuItem key={o.id} value={o.id} sx={{ fontSize: '0.8rem' }}>
                <Tooltip title={o.id} placement="right">
                  <Box component="span" sx={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {o.name || o.id}
                  </Box>
                </Tooltip>
              </MenuItem>
            ))}
          </Select>
          <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.72rem' }}>
            选择本次对话使用的模型
          </Typography>
          {/* 自动折叠思考开关：开启后新生成的深度思考默认折叠、工具参数返回默认不展开 */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25, ml: 'auto', flexShrink: 0 }}>
            <Switch
              size="small"
              checked={!!autoCollapse}
              disabled={disabled}
              onChange={(e) => onAutoCollapseChange?.(e.target.checked)}
            />
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem', userSelect: 'none' }}>
              自动折叠思考
            </Typography>
          </Box>
        </Box>
      )}

      <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1 }}>
        <InputBase
          value={value}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          placeholder={disabled ? 'AI 正在回复…' : '给 AI 助手发消息…'}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              doSend();
            }
          }}
          multiline
          maxRows={3}
          sx={{
            flex: 1,
            px: 1.5,
            py: 1,
            borderRadius: (t) => `${t.shape.borderRadius}px`,
            bgcolor: (t) => alpha(t.palette.text.primary, 0.02),
            border: '1px solid',
            borderColor: (t) => alpha(t.palette.divider, 0.7),
            transition: 'border-color .2s ease, box-shadow .2s ease, background-color .2s ease',
            fontSize: '0.95rem',
            '&.Mui-focused': {
              borderColor: (t) => t.palette.primary.main,
              boxShadow: (t) => `0 0 0 3px ${alpha(t.palette.primary.main, 0.14)}`,
            },
            '& .MuiInputBase-input': { py: 0 },
          }}
        />
        <IconButton
          color="primary"
          disabled={disabled || !value.trim()}
          onClick={doSend}
          sx={{
            flexShrink: 0,
            bgcolor: (t) => alpha(t.palette.primary.main, 0.12),
            '&:hover': { bgcolor: (t) => alpha(t.palette.primary.main, 0.2) },
          }}
        >
          <SendIcon sx={{ fontSize: 22 }} />
        </IconButton>

      </Box>
    </Box>
  );
}

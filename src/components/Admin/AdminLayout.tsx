import { Box, Toolbar, Fade, ThemeProvider } from '@mui/material';
import { createTheme } from '@mui/material/styles';
import { useMemo, useState, useRef, useEffect } from 'react';
import { getThemeOptions } from '@/theme';
import { Outlet, useLocation, useSearchParams } from 'react-router-dom';
import {
  AdminSideBar,
  AdminNavBar,
  adminDrawerWidth,
  adminMiniDrawerWidth,
  adminMobileDrawerWidth,
} from './AdminSideBar';
import { AdminVersionNotice } from './AdminVersionNotice';
import { useUIStore } from '@/stores/uiStore';
import { useSmoothScroll } from '@/hooks/useSmoothScroll';
import { useSafeMediaQuery } from '@/hooks/useSafeMediaQuery';

export function AdminLayout() {
  const location = useLocation();
  // 后台使用独立的高对比度浅色主题，不跟随前台自定义配色，避免浅色主色令控件/文字不可见。
  const adminTheme = useMemo(
    () =>
      createTheme(getThemeOptions('light'), {
        palette: {
          mode: 'light',
          primary: {
            main: '#356b5b',
            light: '#dcebe4',
            dark: '#234b3f',
            contrastText: '#ffffff',
          },
          secondary: {
            main: '#806044',
            light: '#eadfd2',
            dark: '#5c422f',
            contrastText: '#ffffff',
          },
          background: {
            default: '#f2f5f2',
            paper: '#ffffff',
          },
          text: {
            primary: '#202a24',
            secondary: '#59665e',
          },
          divider: '#d5ded8',
          gradient: {
            primary: 'linear-gradient(135deg, #356b5b 0%, #234b3f 100%)',
            hero: 'linear-gradient(135deg, #e4eee8 0%, #edf0e8 100%)',
          },
        },
        components: {
          MuiButton: {
            styleOverrides: {
              root: {
                fontWeight: 600,
              },
              containedPrimary: {
                color: '#ffffff',
                backgroundColor: '#356b5b',
                '&:hover': { backgroundColor: '#234b3f' },
                '&.Mui-disabled': {
                  color: '#ffffff',
                  backgroundColor: '#8aab9d',
                },
              },
              outlinedPrimary: {
                color: '#285746',
                borderColor: '#648a79',
                '&:hover': {
                  borderColor: '#234b3f',
                  backgroundColor: 'rgba(53, 107, 91, 0.08)',
                },
              },
              textPrimary: {
                color: '#285746',
                '&:hover': { backgroundColor: 'rgba(53, 107, 91, 0.08)' },
              },
            },
          },
          MuiTab: {
            styleOverrides: {
              root: {
                color: '#59665e',
                '&.Mui-selected': { color: '#234b3f', fontWeight: 700 },
              },
            },
          },
          MuiOutlinedInput: {
            styleOverrides: {
              notchedOutline: { borderColor: '#aab8af' },
              root: {
                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#648a79' },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#356b5b',
                  borderWidth: 2,
                },
              },
            },
          },
          MuiInputLabel: {
            styleOverrides: {
              root: {
                color: '#59665e',
                '&.Mui-focused': { color: '#285746' },
              },
            },
          },
          MuiSwitch: {
            styleOverrides: {
              switchBase: {
                '&.Mui-checked': { color: '#356b5b' },
                '&.Mui-checked + .MuiSwitch-track': {
                  backgroundColor: '#648a79',
                  opacity: 1,
                },
              },
            },
          },
        },
      }),
    []
  );
  const [searchParams] = useSearchParams();
  // 前台 iframe 弹窗场景：?embed=1 时隐藏后台侧边栏与顶栏，仅留内容区
  const embedded = searchParams.get('embed') === '1';
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const adminNavHidden = useUIStore((state) => state.adminNavHidden);
  const { scrollToTop } = useSmoothScroll(mainRef, {
    lerp: 0.08,
    wheelMultiplier: 1,
    touchMultiplier: 1,
    disableOnTouch: true,
  });

  useEffect(() => {
    scrollToTop(true);
  }, [location.pathname, scrollToTop]);

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const isDesktop = useSafeMediaQuery((t) => t.breakpoints.up('md'), true);
  const currentDrawerWidth = isDesktop
    ? (collapsed ? adminMiniDrawerWidth : adminDrawerWidth)
    : adminMobileDrawerWidth;

  return (
    <ThemeProvider theme={adminTheme}>
    <Box
      sx={{
        display: 'flex',
        minHeight: '100dvh',
        height: '100dvh',
        width: '100%',
        overflow: 'hidden',
        backgroundColor: 'background.default',
      }}
    >
      <Box sx={{ display: adminNavHidden || embedded ? 'none' : 'block' }}>
        <AdminNavBar onMenuClick={handleDrawerToggle} />
      </Box>
      {!embedded && (
        <AdminSideBar
          collapsed={collapsed}
          onToggle={() => setCollapsed(!collapsed)}
          mobileOpen={mobileOpen}
          onMobileClose={() => setMobileOpen(false)}
        />
      )}
      <Box
        ref={mainRef}
        component="main"
        sx={{
          width: embedded ? '100%' : `calc(100% - ${currentDrawerWidth}px)`,
          flexGrow: 1,
          minWidth: 0,
          height: '100dvh',
          overflow: 'auto',
          transition: (theme) =>
            theme.transitions.create('width', {
              easing: theme.transitions.easing.sharp,
              duration: theme.transitions.duration.enteringScreen,
            }),
          willChange: 'width',
        }}
      >
        <Box
          sx={{
            minHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            p: { xs: 2, sm: 3, md: 4 },
          }}
        >
          <Toolbar sx={{ display: adminNavHidden || embedded ? 'none' : { md: 'none' } }} />
          <AdminVersionNotice />
          <Box sx={{ flexGrow: 1, minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
            <Fade in timeout={400} key={location.pathname}>
              <Box sx={{ minWidth: 0, height: '100%' }}>
                <Outlet />
              </Box>
            </Fade>
          </Box>
        </Box>
      </Box>
    </Box>
    </ThemeProvider>
  );
}

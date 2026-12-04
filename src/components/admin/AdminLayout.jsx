import React from "react";
import { Outlet, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Box, Drawer, List, ListItemButton, ListItemIcon, ListItemText, Toolbar, AppBar, Typography, IconButton } from "@mui/material";
import DashboardIcon from "@mui/icons-material/Dashboard";
import ArticleIcon from "@mui/icons-material/Article";
import ListAltIcon from "@mui/icons-material/ListAlt";
import SettingsIcon from "@mui/icons-material/Settings";
import MenuIcon from "@mui/icons-material/Menu";
import OndemandVideoIcon from "@mui/icons-material/OndemandVideo";
import LogoutIcon from "@mui/icons-material/Logout";
import SmartToyIcon from "@mui/icons-material/SmartToy";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import PlaceIcon from "@mui/icons-material/Place";
import WbSunnyIcon from "@mui/icons-material/WbSunny";
import ReportProblemIcon from "@mui/icons-material/ReportProblem";
import ContactPhoneIcon from "@mui/icons-material/ContactPhone";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import CampaignIcon from "@mui/icons-material/Campaign";
import VolunteerActivismIcon from "@mui/icons-material/VolunteerActivism";
import VersionBadge from "../layout/VersionBadge";
import { useAdminAuth } from "../../contexts/AdminAuthContext";

const drawerWidth = 240;

const AdminLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const { logout, isAdmin } = useAdminAuth();

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleLogout = async () => {
    await logout();
    navigate("/admin-login");
  };

  const drawer = (
    <div>
      <Toolbar />
      <List>
        <ListItemButton component={NavLink} to="/admin/phan-anh" selected={location.pathname.startsWith('/admin/phan-anh')}>
          <ListItemIcon><ReportProblemIcon /></ListItemIcon>
          <ListItemText primary="Phản ánh" />
        </ListItemButton>
        {isAdmin && <>
        <ListItemButton component={NavLink} to="/admin/dashboard" selected={location.pathname === '/admin' || location.pathname.startsWith('/admin/dashboard')}>
          <ListItemIcon><DashboardIcon /></ListItemIcon>
          <ListItemText primary="Dashboard" />
        </ListItemButton>
        <ListItemButton component={NavLink} to="/admin/phu-tan-hom-nay" selected={location.pathname.startsWith('/admin/phu-tan-hom-nay')}>
          <ListItemIcon><WbSunnyIcon /></ListItemIcon>
          <ListItemText primary="Phú Tân hôm nay" />
        </ListItemButton>
        <ListItemButton component={NavLink} to="/admin/danh-ba" selected={location.pathname.startsWith('/admin/danh-ba')}>
          <ListItemIcon><ContactPhoneIcon /></ListItemIcon>
          <ListItemText primary="Danh bạ xã" />
        </ListItemButton>
        <ListItemButton component={NavLink} to="/admin/thu-tuc" selected={location.pathname.startsWith('/admin/thu-tuc')}>
          <ListItemIcon><AccountBalanceIcon /></ListItemIcon>
          <ListItemText primary="Thủ tục hành chính" />
        </ListItemButton>
        <ListItemButton component={NavLink} to="/admin/chinh-quyen" selected={location.pathname.startsWith('/admin/chinh-quyen')}>
          <ListItemIcon><CampaignIcon /></ListItemIcon>
          <ListItemText primary="Tin chính quyền" />
        </ListItemButton>
        <ListItemButton component={NavLink} to="/admin/can-giup-do" selected={location.pathname.startsWith('/admin/can-giup-do')}>
          <ListItemIcon><VolunteerActivismIcon /></ListItemIcon>
          <ListItemText primary="Cần giúp đỡ" />
        </ListItemButton>
        <ListItemButton component={NavLink} to="/admin/sections" selected={location.pathname.startsWith('/admin/sections')}>
          <ListItemIcon><ArticleIcon /></ListItemIcon>
          <ListItemText primary="Sections" />
        </ListItemButton>
        <ListItemButton component={NavLink} to="/admin/posts" selected={location.pathname.startsWith('/admin/posts')}>
          <ListItemIcon><ListAltIcon /></ListItemIcon>
          <ListItemText primary="Posts" />
        </ListItemButton>
        <ListItemButton component={NavLink} to="/admin/vlogs" selected={location.pathname.startsWith('/admin/vlogs')}>
          <ListItemIcon><OndemandVideoIcon /></ListItemIcon>
          <ListItemText primary="Vlogs" />
        </ListItemButton>
        <ListItemButton component={NavLink} to="/admin/places" selected={location.pathname.startsWith('/admin/places')}>
          <ListItemIcon><PlaceIcon /></ListItemIcon>
          <ListItemText primary="Du lịch & ẩm thực" />
        </ListItemButton>
        <ListItemButton component={NavLink} to="/admin/ai-agents" selected={location.pathname.startsWith('/admin/ai-agents')}>
          <ListItemIcon><SmartToyIcon /></ListItemIcon>
          <ListItemText primary="AI Agents" />
        </ListItemButton>
        <ListItemButton component={NavLink} to="/admin/settings" selected={location.pathname.startsWith('/admin/settings')}>
          <ListItemIcon><SettingsIcon /></ListItemIcon>
          <ListItemText primary="Settings" />
        </ListItemButton>
        <ListItemButton component={NavLink} to="/admin/galaxy" selected={location.pathname.startsWith('/admin/galaxy')}>
          <ListItemIcon><AutoAwesomeIcon /></ListItemIcon>
          <ListItemText primary="Galaxy" />
        </ListItemButton>
        </>}
      </List>
      <Box sx={{ px: 2, py: 1 }}>
        <VersionBadge />
      </Box>
    </div>
  );

  return (
    <Box sx={{ display: "flex" }}>
      <AppBar position="fixed" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
        <Toolbar>
          <IconButton color="inherit" edge="start" onClick={handleDrawerToggle} sx={{ mr: 2, display: { md: "none" } }}>
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1 }}>
            {isAdmin ? "Admin Dashboard" : "Xử lý phản ánh"}
          </Typography>
          <IconButton color="inherit" onClick={handleLogout} title="Đăng xuất">
            <LogoutIcon />
          </IconButton>
        </Toolbar>
      </AppBar>
      <Box component="nav" sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }} aria-label="admin navigation">
        {/* Mobile drawer */}
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{ keepMounted: true }}
          sx={{ display: { xs: "block", md: "none" }, "& .MuiDrawer-paper": { boxSizing: "border-box", width: drawerWidth } }}
        >
          {drawer}
        </Drawer>
        {/* Desktop drawer */}
        <Drawer
          variant="permanent"
          sx={{ display: { xs: "none", md: "block" }, "& .MuiDrawer-paper": { boxSizing: "border-box", width: drawerWidth } }}
          open
        >
          {drawer}
        </Drawer>
      </Box>
      <Box component="main" sx={{ flexGrow: 1, p: 3, width: { md: `calc(100% - ${drawerWidth}px)` } }}>
        <Toolbar />
        <Outlet />
      </Box>
    </Box>
  );
};

export default AdminLayout;

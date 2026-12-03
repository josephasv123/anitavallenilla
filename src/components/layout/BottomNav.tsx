import React from 'react';
import {
  CreditCard,
  LayoutDashboard,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AppTab } from '../../types';

interface BottomNavProps {
  pendingVerificationCount: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({ pendingVerificationCount }) => {
  const { activeTab, setActiveTab } = useApp();

  const items: Array<{ id: AppTab; label: string; icon: React.ReactNode; badge?: number }> = [
    {
      id: 'payments',
      label: 'Pagos',
      icon: <CreditCard className="h-5 w-5" />,
      badge: pendingVerificationCount,
    },
    { id: 'students', label: 'Alumnas', icon: <Users className="h-5 w-5" /> },
    { id: 'dashboard', label: 'Inicio', icon: <LayoutDashboard className="h-5 w-5" /> },
    { id: 'events', label: 'Vestuarios', icon: <Sparkles className="h-5 w-5" /> },
    { id: 'settings', label: 'Ajustes', icon: <Settings className="h-5 w-5" /> },
  ];

  const activeIndex = Math.max(0, items.findIndex((item) => item.id === activeTab));
  const activeItem = items[activeIndex];

  const renderItem = (item: (typeof items)[number]) => {
    const active = activeTab === item.id;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => setActiveTab(item.id)}
        aria-current={active ? 'page' : undefined}
        className={`mobile-nav-item ${item.id === 'dashboard' ? 'is-home' : ''} ${active ? 'is-active' : ''}`}
      >
        <span className="mobile-nav-static-icon" aria-hidden="true">
          {item.icon}
        </span>
        {item.badge !== undefined && item.badge > 0 && (
          <span className={`mobile-nav-badge ${active ? 'is-active' : ''}`}>
            {item.badge > 99 ? '99+' : item.badge}
          </span>
        )}
        <span className="mobile-nav-label">{item.label}</span>
      </button>
    );
  };

  return (
    <nav aria-label="Navegación principal móvil" className="mobile-bottom-nav md:hidden">
      <div className="mobile-nav-rail">
        <span
          aria-hidden="true"
          className={`mobile-nav-indicator ${activeItem.id === 'dashboard' ? 'is-home' : ''}`}
          style={{ left: `${activeIndex * 20}%` }}
        >
          {activeItem.icon}
        </span>
        {items.map(renderItem)}
      </div>
    </nav>
  );
};

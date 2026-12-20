import { useState } from 'react';
import {
  BookOpen, Bot, BrainCircuit, Calendar, CheckSquare, ChevronDown, ClipboardList, Cloud, Code2,
  FileDown, Flame, FolderGit2, Globe, Heart, Languages, Layout, Mic, Network,
  Palette, ScrollText, Settings, Sparkles, Target, Terminal, Timer, TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import type { AppLanguage, NavTab } from '../types';
import { isSiteTabEnabled, type PublicSiteConfig } from '../siteConfig';
import { TRANSLATIONS } from '../data/translations';

export const navigationLabels = {
  ug: { menu: 'قوراللار تىزىملىكى', close: 'تىزىملىكنى تاقاش', groups: ['ئاساسىي قوراللار', 'AI قوراللىرى', 'پىلان ۋە تەھلىل', 'ھۆججەت ۋە تەڭشەك'] },
  en: { menu: 'Navigation menu', close: 'Close navigation', groups: ['Essential tools', 'AI tools', 'Planning and insights', 'Files and settings'] },
  tr: { menu: 'Gezinme menüsü', close: 'Menüyü kapat', groups: ['Temel araçlar', 'Yapay zekâ araçları', 'Planlama ve analiz', 'Dosyalar ve ayarlar'] },
  ar: { menu: 'قائمة التنقل', close: 'إغلاق القائمة', groups: ['الأدوات الأساسية', 'أدوات الذكاء الاصطناعي', 'التخطيط والتحليل', 'الملفات والإعدادات'] },
} satisfies Record<AppLanguage, { menu: string; close: string; groups: [string, string, string, string] }>;

interface SiteNavigationProps {
  lang: AppLanguage;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  modules?: PublicSiteConfig['modules'];
}

type Item = { id: NavTab; label: string; icon: LucideIcon };

const groupIcons = [Layout, Sparkles, TrendingUp, Settings];

export function getNavigationGroups(lang: AppLanguage, modules?: PublicSiteConfig['modules']) {
  const t = TRANSLATIONS[lang];
  const groups: Item[][] = [
    [
      { id: 'dashboard', label: t.hub, icon: Sparkles },
      { id: 'assistant', label: t.assistant, icon: Bot },
      { id: 'productivity', label: t.tasksAndNotes, icon: CheckSquare },
      { id: 'projects', label: t.projects, icon: FolderGit2 },
      { id: 'calendar', label: t.calendar, icon: Calendar },
      { id: 'knowledge', label: t.knowledge, icon: BookOpen },
    ],
    [
      { id: 'codingStudio', label: t.codingStudio || 'Coding Studio', icon: Code2 },
      { id: 'imageStudio', label: t.imageStudio || 'AI Image Studio', icon: Palette },
      { id: 'languageTutor', label: t.languageTutor || 'Language Tutor', icon: Languages },
      { id: 'contractBuilder', label: t.contractBuilder || 'Contracts & Docs', icon: ScrollText },
      { id: 'promptlab', label: t.promptlab, icon: Terminal },
      { id: 'voicememos', label: t.voicememo, icon: Mic },
      { id: 'webReader', label: t.webreader, icon: Globe },
    ],
    [
      { id: 'blueprint', label: t.blueprint, icon: Layout },
      { id: 'analytics', label: t.analytics || 'Analytics', icon: TrendingUp },
      { id: 'okrGoals', label: t.okr, icon: Target },
      { id: 'standup', label: t.standup, icon: ClipboardList },
      { id: 'mindmap', label: t.mindmap, icon: Network },
      { id: 'flashcards', label: t.flashcards, icon: BrainCircuit },
      { id: 'financeAndHabits', label: t.financeAndHabits, icon: Flame },
      { id: 'focus', label: t.focusAndTools, icon: Timer },
      { id: 'mindfulness', label: t.mindfulness || 'Mindfulness', icon: Heart },
    ],
    [
      { id: 'docExporter', label: t.exporter, icon: FileDown },
      { id: 'cloudSync', label: t.cloudSync || 'Cloud Sync', icon: Cloud },
      { id: 'settings', label: t.settings, icon: Settings },
    ],
  ];
  return groups.map(items => items.filter(({ id }) => isSiteTabEnabled(id, modules)));
}

export function SiteNavigation({ lang, activeTab, onSelectTab, modules }: SiteNavigationProps) {
  const labels = navigationLabels[lang];
  const currentTab = activeTab === 'codeStudio' ? 'codingStudio' : activeTab;
  const groups = getNavigationGroups(lang, modules);
  const activeGroup = groups.findIndex((items) => items.some(({ id }) => id === currentTab));
  const [expansion, setExpansion] = useState<{ tab: NavTab; group: number | null }>({ tab: currentTab, group: activeGroup });
  const expandedGroup = expansion.tab === currentTab ? expansion.group : activeGroup;

  return (
    <nav aria-label={labels.menu} className="workspace-sidebar-nav">
      {groups.map((visibleItems, index) => {
        const title = labels.groups[index];
        const GroupIcon = groupIcons[index];
        const groupId = `nav-group-${index}`;
        const expanded = expandedGroup === index;
        if (!visibleItems.length) return null;
        return (
          <section key={index} data-nav-group={index}>
            <h2>
              <button type="button" id={groupId} aria-controls={`${groupId}-items`} aria-expanded={expanded} data-active={activeGroup === index}
                onClick={() => setExpansion({ tab: currentTab, group: expanded ? null : index })}
                className="workspace-nav-group">
                <span className="workspace-nav-icon"><GroupIcon className="size-4" aria-hidden="true" /></span>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{title}</span>
                <ChevronDown className={`size-4 shrink-0 opacity-70 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
            </h2>
            <ul id={`${groupId}-items`} aria-labelledby={groupId} hidden={!expanded} className="workspace-nav-list space-y-0.5">
              {visibleItems.map(({ id, label, icon: Icon }) => (
                <li key={id}>
                  <button
                    id={`nav-tab-${id}`}
                    type="button"
                    aria-current={currentTab === id ? 'page' : undefined}
                    className="workspace-nav-item aria-[current=page]:font-bold"
                    onClick={() => onSelectTab(id)}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </nav>
  );
}

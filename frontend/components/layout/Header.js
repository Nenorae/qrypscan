import Link from 'next/link';
import { useRouter } from 'next/router';
import { useTheme } from '../../context/ThemeContext';
import { useEffect, useState } from 'react';

export default function Header() {
    const { theme, toggleTheme, mounted } = useTheme();
    const [showButton, setShowButton] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const router = useRouter();

    useEffect(() => {
        setShowButton(mounted);
    }, [mounted]);

    const isActive = (path) => {
        if (path === '/') return router.pathname === '/';
        return router.pathname.startsWith(path);
    };

    const isAuditsActive = router.pathname.startsWith('/audit');
    const isMonitorActive = router.pathname.startsWith('/monitor');

    const navLinkClass = (active) =>
        `px-3 py-2 rounded-md text-sm font-medium transition-colors ${
            active
                ? 'bg-blue-600 text-white'
                : 'text-gray-300 hover:bg-gray-700 hover:text-white'
        }`;

    return (
        <nav className="bg-gray-800 shadow-md mb-8 sticky top-0 z-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-16">
                    <div className="flex items-center space-x-3">
                        <Link href="/" className="text-2xl font-bold text-gray-100 flex items-center space-x-2">
                            <span>🚀</span>
                            <span>QrypScan</span>
                        </Link>
                    </div>

                    {/* Desktop Navigation */}
                    <div className="hidden md:flex items-center space-x-2">
                        <Link href="/" className={navLinkClass(isActive('/'))}>
                            Home
                        </Link>
                        <Link href="/blocks" className={navLinkClass(isActive('/blocks') || isActive('/block'))}>
                            Blocks
                        </Link>
                        <Link href="/transactions" className={navLinkClass(isActive('/transactions') || isActive('/tx'))}>
                            Transactions
                        </Link>
                        <Link href="/contracts" className={navLinkClass(isActive('/contracts') || isActive('/contract'))}>
                            Contracts
                        </Link>
                        
                        {/* EzSign Audits Nav with Verified Badge */}
                        <Link
                            href="/audits"
                            className={`px-3 py-2 rounded-md text-sm font-medium inline-flex items-center space-x-1.5 transition-colors ${
                                isAuditsActive
                                    ? 'bg-blue-600 text-white'
                                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                            }`}
                        >
                            <span>EzSign Audits</span>
                            <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                Verified
                            </span>
                        </Link>

                        {/* Monitor Nav */}
                        <Link
                            href="/monitor"
                            className={`px-3 py-2 rounded-md text-sm font-medium inline-flex items-center space-x-1.5 transition-colors ${
                                isMonitorActive
                                    ? 'bg-blue-600 text-white'
                                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                            }`}
                        >
                            <span>⚡ Monitor</span>
                        </Link>

                        {showButton && (
                            <button
                                onClick={toggleTheme}
                                title={theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
                                className="ml-2 p-2 rounded-md text-gray-300 hover:bg-gray-700 hover:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                            >
                                {theme === 'dark' ? '☀️' : '🌙'}
                            </button>
                        )}
                    </div>

                    {/* Mobile Menu Button */}
                    <div className="md:hidden flex items-center space-x-2">
                        {showButton && (
                            <button
                                onClick={toggleTheme}
                                className="p-2 rounded-md text-gray-300 hover:bg-gray-700 hover:text-white focus:outline-none"
                            >
                                {theme === 'dark' ? '☀️' : '🌙'}
                            </button>
                        )}
                        <button
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            className="p-2 rounded-md text-gray-300 hover:bg-gray-700 hover:text-white focus:outline-none"
                            aria-label="Toggle Navigation"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                {mobileMenuOpen ? (
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                ) : (
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                                )}
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Mobile Dropdown */}
                {mobileMenuOpen && (
                    <div className="md:hidden px-2 pt-2 pb-3 space-y-1 border-t border-gray-700">
                        <Link
                            href="/"
                            onClick={() => setMobileMenuOpen(false)}
                            className={`block px-3 py-2 rounded-md text-base font-medium ${
                                isActive('/') ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                            }`}
                        >
                            Home
                        </Link>
                        <Link
                            href="/blocks"
                            onClick={() => setMobileMenuOpen(false)}
                            className={`block px-3 py-2 rounded-md text-base font-medium ${
                                isActive('/blocks') || isActive('/block') ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                            }`}
                        >
                            Blocks
                        </Link>
                        <Link
                            href="/transactions"
                            onClick={() => setMobileMenuOpen(false)}
                            className={`block px-3 py-2 rounded-md text-base font-medium ${
                                isActive('/transactions') || isActive('/tx') ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                            }`}
                        >
                            Transactions
                        </Link>
                        <Link
                            href="/contracts"
                            onClick={() => setMobileMenuOpen(false)}
                            className={`block px-3 py-2 rounded-md text-base font-medium ${
                                isActive('/contracts') || isActive('/contract') ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                            }`}
                        >
                            Contracts
                        </Link>
                        <Link
                            href="/audits"
                            onClick={() => setMobileMenuOpen(false)}
                            className={`flex items-center justify-between px-3 py-2 rounded-md text-base font-medium ${
                                isAuditsActive ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                            }`}
                        >
                            <span>EzSign Audits</span>
                            <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                Verified
                            </span>
                        </Link>
                        <Link
                            href="/monitor"
                            onClick={() => setMobileMenuOpen(false)}
                            className={`flex items-center justify-between px-3 py-2 rounded-md text-base font-medium ${
                                isMonitorActive ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                            }`}
                        >
                            <span>⚡ Monitor</span>
                        </Link>
                    </div>
                )}
            </div>
        </nav>
    );
}

import React from 'react';

import Home from 'views/customer/Home.js';
import Wallet from 'views/customer/Wallet';
import Profile from 'views/customer/Profile.js';
import ContactUs from 'views/customer/ContactUs';
import AboutUs from 'views/customer/AboutUs';
import Support from 'views/customer/Support';
import WalletTest from 'views/customer/WalletTest';
import { isDev } from '../lib/helper';

var routes = [
  {
    path: '/',
    name: 'Home',
    icon: 'fas fa-house',
    component: <Home />,
    layout: '',
    requiresAuth: false,
  },
  {
    path: '/wallet',
    name: 'Wallet',
    icon: 'fas fa-wallet',
    component: <Wallet />,
    layout: '',
    requiresAuth: true,
  },
  {
    path: '/profile',
    name: 'Profile',
    icon: 'fas fa-user',
    component: <Profile />,
    layout: '',
    requiresAuth: true,
  },
  {
    path: '/contact-us',
    name: 'Contact Us',
    icon: 'tim-icons icon-single-02',
    component: <ContactUs />,
    layout: '',
    requiresAuth: false,
    showInSidebar: false,
  },
  {
    path: '/about-us',
    name: 'About Us',
    icon: 'tim-icons icon-single-02',
    component: <AboutUs />,
    layout: '',
    requiresAuth: true,
    showInSidebar: false,
  },
  {
    path: '/support',
    name: 'Support',
    icon: 'fas fa-headset',
    component: <Support />,
    layout: '',
    requiresAuth: true,
  },
  {
    path: '/ticket/:id',
    name: 'Ticket',
    icon: 'tim-icons icon-single-02',
    component: <Support />,
    layout: '',
    requiresAuth: true,
    showInSidebar: false,
  },
  {
    path: '/wallet-test',
    name: 'Wallet Test',
    icon: 'fas fa-gear',
    component: <WalletTest />,
    layout: '',
    requiresAuth: true,
    showInSidebar: isDev(),
    badge: 'TEST',
  },
];

export default routes;

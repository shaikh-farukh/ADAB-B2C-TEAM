import React from 'react';
import { Outlet } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';

const Layout = () => {
  return (
    <>
      <Header />
      <main>
        {/* The Outlet component renders the current matched route's component */}
        <Outlet />
      </main>
      <Footer />
    </>
  );
};

export default Layout;
